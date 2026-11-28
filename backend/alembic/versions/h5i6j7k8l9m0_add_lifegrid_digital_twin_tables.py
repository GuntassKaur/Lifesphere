"""add_lifegrid_digital_twin_tables

Revision ID: h5i6j7k8l9m0
Revises: g4h5i6j7k8l9
Create Date: 2026-11-14 15:40:00.000000

Adds structured LIFEGRID — Life-Aware Predictive Digital Twin tables:
- tariff_configurations
- households
- rooms
- appliances
- calibration_runs
- simulation_scenarios
- energy_devices
- energy_readings
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'h5i6j7k8l9m0'
down_revision: Union[str, None] = 'g4h5i6j7k8l9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'tariff_configurations',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('code', sa.String(length=80), nullable=False, unique=True),
        sa.Column('name', sa.String(length=150), nullable=False),
        sa.Column('provider', sa.String(length=100), nullable=False),
        sa.Column('region', sa.String(length=100), nullable=False),
        sa.Column('currency', sa.String(length=10), nullable=False, server_default='INR'),
        sa.Column('fixed_monthly_charge', sa.Float(), nullable=False, server_default='120.0'),
        sa.Column('electricity_duty_pct', sa.Float(), nullable=False, server_default='9.0'),
        sa.Column('slabs', postgresql.JSON(astext_type=sa.Text()), nullable=False),
        sa.Column('tod_windows', postgresql.JSON(astext_type=sa.Text()), nullable=True),
        sa.Column('is_default', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('data_origin', sa.String(length=40), nullable=False, server_default='USER_ESTIMATE'),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )

    op.create_table(
        'households',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=True),
        sa.Column('name', sa.String(length=150), nullable=False),
        sa.Column('preset_key', sa.String(length=60), nullable=True),
        sa.Column('is_demo', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('city', sa.String(length=100), nullable=False, server_default='Bengaluru'),
        sa.Column('climate_zone', sa.String(length=60), nullable=False, server_default='Tropical Savanna / Moderate'),
        sa.Column('occupants_count', sa.Integer(), nullable=False, server_default='3'),
        sa.Column('work_from_home_days', sa.Integer(), nullable=False, server_default='2'),
        sa.Column('monthly_energy_budget_inr', sa.Float(), nullable=False, server_default='3200.0'),
        sa.Column('tariff_code', sa.String(length=80), nullable=False, server_default='bescom_domestic_2026'),
        sa.Column('calibration_factor', sa.Float(), nullable=False, server_default='1.0'),
        sa.Column('calibration_confidence', sa.Float(), nullable=False, server_default='0.72'),
        sa.Column('last_calibrated_at', sa.DateTime(), nullable=True),
        sa.Column('data_origin', sa.String(length=40), nullable=False, server_default='USER_ESTIMATE'),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
    )

    op.create_table(
        'rooms',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('household_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('households.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('room_type', sa.String(length=60), nullable=False),
        sa.Column('floor_area_sqft', sa.Float(), nullable=False, server_default='160.0'),
        sa.Column('floor_plan_x', sa.Integer(), nullable=False, server_default='20'),
        sa.Column('floor_plan_y', sa.Integer(), nullable=False, server_default='20'),
        sa.Column('floor_plan_w', sa.Integer(), nullable=False, server_default='180'),
        sa.Column('floor_plan_h', sa.Integer(), nullable=False, server_default='130'),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )

    op.create_table(
        'appliances',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('household_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('households.id', ondelete='CASCADE'), nullable=False),
        sa.Column('room_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('rooms.id', ondelete='SET NULL'), nullable=True),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('category', sa.String(length=60), nullable=False),
        sa.Column('room_name', sa.String(length=100), nullable=False, server_default='Living Room'),
        sa.Column('rated_power_watts', sa.Float(), nullable=False),
        sa.Column('daily_hours', sa.Float(), nullable=False),
        sa.Column('min_daily_hours', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('max_daily_hours', sa.Float(), nullable=False, server_default='24.0'),
        sa.Column('days_per_week', sa.Float(), nullable=False, server_default='7.0'),
        sa.Column('duty_cycle', sa.Float(), nullable=False, server_default='1.0'),
        sa.Column('star_rating', sa.Integer(), nullable=False, server_default='4'),
        sa.Column('is_essential', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('is_shiftable', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('wfh_sensitive', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('preferred_window', sa.String(length=60), nullable=False, server_default='18:00-23:00'),
        sa.Column('confidence', sa.Float(), nullable=False, server_default='0.75'),
        sa.Column('data_origin', sa.String(length=40), nullable=False, server_default='USER_ESTIMATE'),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
    )

    op.create_table(
        'calibration_runs',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('household_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('households.id', ondelete='CASCADE'), nullable=False),
        sa.Column('utility_record_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('utility_records.id', ondelete='SET NULL'), nullable=True),
        sa.Column('billing_month', sa.String(length=30), nullable=False),
        sa.Column('billed_kwh', sa.Float(), nullable=False),
        sa.Column('billed_amount_inr', sa.Float(), nullable=True),
        sa.Column('uncalibrated_kwh', sa.Float(), nullable=False),
        sa.Column('calibrated_kwh', sa.Float(), nullable=False),
        sa.Column('scaling_factor', sa.Float(), nullable=False),
        sa.Column('residual_error_pct', sa.Float(), nullable=False),
        sa.Column('confidence_after', sa.Float(), nullable=False),
        sa.Column('adjustments_log', postgresql.JSON(astext_type=sa.Text()), nullable=False),
        sa.Column('data_origin', sa.String(length=40), nullable=False, server_default='MODEL_DERIVED'),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )

    op.create_table(
        'simulation_scenarios',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('household_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('households.id', ondelete='CASCADE'), nullable=True),
        sa.Column('scenario_name', sa.String(length=150), nullable=False),
        sa.Column('preset_key', sa.String(length=60), nullable=True),
        sa.Column('is_demo', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('modifications', postgresql.JSON(astext_type=sa.Text()), nullable=False),
        sa.Column('baseline_monthly_kwh', sa.Float(), nullable=False),
        sa.Column('modified_monthly_kwh', sa.Float(), nullable=False),
        sa.Column('recommended_monthly_kwh', sa.Float(), nullable=False),
        sa.Column('baseline_cost_inr', sa.Float(), nullable=False),
        sa.Column('modified_cost_inr', sa.Float(), nullable=False),
        sa.Column('recommended_cost_inr', sa.Float(), nullable=False),
        sa.Column('monthly_savings_inr', sa.Float(), nullable=False),
        sa.Column('annual_savings_inr', sa.Float(), nullable=False),
        sa.Column('confidence', sa.Float(), nullable=False),
        sa.Column('model_version', sa.String(length=40), nullable=False, server_default='lifegrid-twin-v1.0'),
        sa.Column('data_origin', sa.String(length=40), nullable=False, server_default='SIMULATED'),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )

    op.create_table(
        'energy_devices',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('household_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('households.id', ondelete='CASCADE'), nullable=True),
        sa.Column('device_uid', sa.String(length=100), nullable=False, unique=True),
        sa.Column('name', sa.String(length=120), nullable=False, server_default='ESP32 Energy Node (SCT-013 CT Clamp)'),
        sa.Column('firmware_version', sa.String(length=40), nullable=False, server_default='esp32-gridmind-v1.2'),
        sa.Column('is_online', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('last_seen_at', sa.DateTime(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )

    op.create_table(
        'energy_readings',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('device_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('energy_devices.id', ondelete='CASCADE'), nullable=False),
        sa.Column('voltage_v', sa.Float(), nullable=False, server_default='230.0'),
        sa.Column('current_a', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('instantaneous_power_watts', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('cumulative_kwh', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('data_origin', sa.String(length=40), nullable=False, server_default='MEASURED'),
        sa.Column('recorded_at', sa.DateTime(), nullable=True),
    )


def downgrade() -> None:
    op.drop_table('energy_readings')
    op.drop_table('energy_devices')
    op.drop_table('simulation_scenarios')
    op.drop_table('calibration_runs')
    op.drop_table('appliances')
    op.drop_table('rooms')
    op.drop_table('households')
    op.drop_table('tariff_configurations')

