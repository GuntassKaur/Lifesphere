import uuid
import hashlib
from typing import Tuple, Dict, Any, Optional, List, Iterator
import httpx
from storage3 import create_client as create_storage_client
from storage3._sync.client import SyncStorageClient
from utils.config import (
    SUPABASE_URL,
    SUPABASE_KEY,
    SUPABASE_SERVICE_ROLE_KEY,
    SUPABASE_BUCKET_NAME,
)
from utils.security import create_access_token


class SupabaseStorageClientWrapper:
    """
    Exposes `.storage` initialized via the official `storage3.create_client` SDK.
    Supports both Supabase publishable/opaque keys (`sb_publishable_...`) and
    JWT keys (`eyJ...`) without any unsafe validation bypasses, while keeping
    `SUPABASE_KEY` and `SUPABASE_SERVICE_ROLE_KEY` strictly separate.
    """

    def __init__(self, storage_client: SyncStorageClient):
        self.storage = storage_client


def _build_storage_headers(
    user_id: Optional[uuid.UUID] = None,
    access_token: Optional[str] = None,
    use_service_role: bool = False,
) -> Dict[str, str]:
    api_key = (
        SUPABASE_SERVICE_ROLE_KEY
        if (use_service_role and SUPABASE_SERVICE_ROLE_KEY)
        else SUPABASE_KEY
    )
    if not api_key:
        raise RuntimeError("Missing SUPABASE_KEY in environment configuration.")

    headers: Dict[str, str] = {
        "apikey": api_key,
    }

    # Only attach Authorization: Bearer <api_key> when api_key is a 3-part JWT.
    # For opaque keys (sb_publishable_... / sb_secret_...), Supabase's API gateway
    # exchanges `apikey` into a gateway JWT automatically when Authorization is omitted.
    if api_key.count(".") == 2:
        headers["Authorization"] = f"Bearer {api_key}"

    # Attach signed user token for per-user RLS ownership verification on storage.objects
    token = access_token or (create_access_token(user_id=user_id) if user_id else None)
    if token:
        headers["x-lifesphere-token"] = token

    return headers


def get_supabase_client(
    user_id: Optional[uuid.UUID] = None,
    access_token: Optional[str] = None,
    use_service_role: bool = False,
) -> SupabaseStorageClientWrapper:
    """
    Initializes a Supabase Storage client using the official `storage3` SDK.
    When `user_id` or `access_token` is provided, requests are scoped to that
    authenticated user for PostgreSQL RLS enforcement on the private `documents` bucket.
    """
    if not SUPABASE_URL:
        raise RuntimeError("Missing SUPABASE_URL in environment configuration.")

    try:
        storage_url = f"{SUPABASE_URL.rstrip('/')}/storage/v1"
        headers = _build_storage_headers(
            user_id=user_id,
            access_token=access_token,
            use_service_role=use_service_role,
        )
        storage_client = create_storage_client(
            url=storage_url,
            headers=headers,
            is_async=False,
        )
        return SupabaseStorageClientWrapper(storage_client)
    except Exception as e:
        raise RuntimeError(
            f"Failed to initialize Supabase storage client. Please check SUPABASE_KEY in .env: {str(e)}"
        )


# Define file validation constants
# 10 MB maximum upload limit (in bytes)
MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024

# Allowed Mime Types
ALLOWED_MIME_TYPES = {
    "application/pdf": ".pdf",
    "image/png": ".png",
    "image/jpeg": ".jpeg",
    "image/jpg": ".jpg",
}


class StorageService:
    @staticmethod
    def calculate_checksum(file_bytes: bytes) -> str:
        """
        Computes the SHA-256 hash checksum of raw file bytes.
        This will be used for indexing and file de-duplication checks.
        """
        sha256_hash = hashlib.sha256()
        sha256_hash.update(file_bytes)
        return sha256_hash.hexdigest()

    @staticmethod
    def validate_file(file_bytes: bytes, filename: str, content_type: str) -> str:
        """
        Validates file size constraints and checks if the mime-type is supported.
        Returns the clean file extension if valid; raises ValueError if invalid.
        """
        file_size = len(file_bytes)
        if file_size > MAX_FILE_SIZE_BYTES:
            raise ValueError(
                f"File size exceeds limit of 10MB. Uploaded: {file_size / (1024 * 1024):.2f}MB"
            )

        mime = content_type.lower().strip()

        if mime not in ALLOWED_MIME_TYPES:
            ext = "." + filename.split(".")[-1].lower() if "." in filename else ""
            matched_mime = None
            for key, val in ALLOWED_MIME_TYPES.items():
                if val == ext:
                    matched_mime = key
                    break

            if not matched_mime:
                raise ValueError(
                    f"Unsupported file type: {content_type}. Only PDF, PNG, JPG, JPEG are allowed."
                )
            mime = matched_mime

        return ALLOWED_MIME_TYPES[mime]

    @classmethod
    def list_buckets(cls, user_id: Optional[uuid.UUID] = None):
        """
        Lists accessible storage buckets using the official storage3 client.
        """
        client = get_supabase_client(user_id=user_id)
        return client.storage.list_buckets()

    @classmethod
    def create_signed_url(
        cls,
        storage_path: str,
        user_id: uuid.UUID,
        expires_in: int = 3600,
    ) -> str:
        """
        Creates a time-limited signed URL for an object in the private `documents` bucket
        after verifying ownership via per-user RLS.
        """
        client = get_supabase_client(user_id=user_id)
        res = client.storage.from_(SUPABASE_BUCKET_NAME).create_signed_url(
            storage_path, expires_in
        )
        if isinstance(res, dict):
            return res.get("signedURL") or res.get("signedUrl") or ""
        return str(res)

    @classmethod
    def upload_document(
        cls,
        file_bytes: bytes,
        filename: str,
        content_type: str,
        user_id: uuid.UUID,
        access_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Validates, checksums, and uploads file bytes directly to the PRIVATE
        `documents` bucket in Supabase Storage under `{user_id}/{uuid}_{filename}`.
        """
        ext = cls.validate_file(file_bytes, filename, content_type)

        clean_filename = "".join(c for c in filename if c.isalnum() or c in "._-").strip()
        if not clean_filename:
            clean_filename = "document" + ext

        unique_id = uuid.uuid4()
        storage_path = f"{str(user_id)}/{str(unique_id)}_{clean_filename}"
        checksum = cls.calculate_checksum(file_bytes)

        try:
            client = get_supabase_client(user_id=user_id, access_token=access_token)
            client.storage.from_(SUPABASE_BUCKET_NAME).upload(
                path=storage_path,
                file=file_bytes,
                file_options={"content-type": content_type},
            )

            # Generate a signed URL for the private bucket object (fallback to authenticated URI)
            try:
                signed_res = client.storage.from_(SUPABASE_BUCKET_NAME).create_signed_url(
                    storage_path, 3600
                )
                file_url = (
                    (signed_res.get("signedURL") or signed_res.get("signedUrl"))
                    if isinstance(signed_res, dict)
                    else None
                )
            except Exception:
                file_url = None

            if not file_url:
                file_url = f"{SUPABASE_URL.rstrip('/')}/storage/v1/object/authenticated/{SUPABASE_BUCKET_NAME}/{storage_path}"

            return {
                "file_url": file_url,
                "storage_path": storage_path,
                "checksum": checksum,
                "file_size": len(file_bytes),
                "mime_type": content_type,
            }

        except Exception as e:
            raise RuntimeError(f"Supabase Storage Upload failed: {str(e)}")

    @classmethod
    def download_document(
        cls,
        storage_path: str,
        user_id: Optional[uuid.UUID] = None,
        access_token: Optional[str] = None,
    ) -> bytes:
        """
        Downloads raw file bytes from the private `documents` bucket.
        Enforces user ownership through Supabase Storage RLS policies.
        """
        try:
            client = get_supabase_client(user_id=user_id, access_token=access_token)
            return client.storage.from_(SUPABASE_BUCKET_NAME).download(storage_path)
        except Exception as e:
            raise RuntimeError(f"Supabase Storage Download failed: {str(e)}")

    @classmethod
    def stream_document(
        cls,
        storage_path: str,
        user_id: Optional[uuid.UUID] = None,
        access_token: Optional[str] = None,
    ) -> Tuple[Iterator[bytes], Optional[str], Optional[str]]:
        """
        Streams raw file chunks from the private `documents` bucket using per-user RLS headers
        without buffering the entire file in memory.
        Returns `(chunk_iterator, content_type, content_length)`.
        """
        if not SUPABASE_URL:
            raise RuntimeError("Missing SUPABASE_URL in environment configuration.")

        clean_path = storage_path.lstrip("/")
        object_url = (
            f"{SUPABASE_URL.rstrip('/')}/storage/v1/object/authenticated/"
            f"{SUPABASE_BUCKET_NAME}/{clean_path}"
        )
        headers = _build_storage_headers(user_id=user_id, access_token=access_token)

        client = httpx.Client(timeout=60.0)
        stream_ctx = client.stream("GET", object_url, headers=headers)
        try:
            resp = stream_ctx.__enter__()
        except Exception as e:
            client.close()
            raise RuntimeError(f"Supabase Storage stream connection failed: {str(e)}")

        if resp.status_code == 404:
            stream_ctx.__exit__(None, None, None)
            client.close()
            raise FileNotFoundError("Document file not found in storage.")
        if resp.status_code in (401, 403):
            stream_ctx.__exit__(None, None, None)
            client.close()
            raise PermissionError("Not authorized to access this document file.")
        if resp.status_code >= 400:
            status_code = resp.status_code
            stream_ctx.__exit__(None, None, None)
            client.close()
            raise RuntimeError(f"Supabase Storage Download failed with status {status_code}.")

        content_type = resp.headers.get("content-type")
        content_length = resp.headers.get("content-length")

        def _iter_chunks() -> Iterator[bytes]:
            try:
                for chunk in resp.iter_bytes(chunk_size=65536):
                    if chunk:
                        yield chunk
            finally:
                try:
                    stream_ctx.__exit__(None, None, None)
                finally:
                    client.close()

        return _iter_chunks(), content_type, content_length

    @classmethod
    def delete_document(
        cls,
        storage_path: str,
        user_id: Optional[uuid.UUID] = None,
        access_token: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Deletes a file from the private `documents` bucket.
        Enforces user ownership through Supabase Storage RLS policies; raises PermissionError
        if the object could not be deleted (e.g., unauthorized or non-existent).
        """
        try:
            client = get_supabase_client(user_id=user_id, access_token=access_token)
            deleted = client.storage.from_(SUPABASE_BUCKET_NAME).remove([storage_path])
            if not deleted:
                raise PermissionError(
                    "Storage object deletion rejected (unauthorized or object not found)."
                )
            return deleted
        except PermissionError:
            raise
        except Exception as e:
            raise RuntimeError(f"Supabase Storage Delete failed: {str(e)}")
