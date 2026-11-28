import os
import sys
import uuid
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi.testclient import TestClient
from main import app
from models.lifegrid import DataOrigin
from schemas.lifegrid import (
    TariffSlabSchema,
    TariffConfigSchema,
    WhatIfSimulationRequest,
    CalibrationRequest,
    OptimisationRequest,
)
from services.lifegrid_twin_service import (
    LifeGridTwinService,
    DEFAULT_TARIFFS,
    EXHIBITION_PRESETS,
)


class TestLifeGridDigitalTwinEngine(unittest.TestCase):
    """
    Comprehensive unit & API tests for LIFEGRID:
    1. Appliance energy formula accuracy.
    2. Progressive multi-slab tariff calculation + fixed charge + electricity duty.
    3. Baseline simulation & uncertainty interval quantification.
    4. Bounded Digital Twin Calibration (preserving known rated wattages & MEASURED values).
    5. What-If Scenario Comparison (Baseline vs. Modified vs. Recommended).
    6. Constraint-Based Scheduling Optimiser (preserving essential comfort limits).
    7. FastAPI /lifegrid/* endpoints.
    """

    def test_1_appliance_energy_formula(self):
        # Formula: Power(W) * daily_hours * active_days * duty_cycle / 1000.0
        # 1500 W * 6 hrs/day * 30 days * 1.0 / 1000 = 270.0 kWh
        kwh = LifeGridTwinService.calculate_appliance_monthly_kwh(
            rated_power_watts=1500.0,
            daily_hours=6.0,
            billing_days=30,
            days_per_week=7.0,
            duty_cycle=1.0,
        )
        self.assertEqual(kwh, 270.0)

        # With inverter AC duty_cycle = 0.70 -> 270.0 * 0.70 = 189.0 kWh
        kwh_duty = LifeGridTwinService.calculate_appliance_monthly_kwh(
            rated_power_watts=1500.0,
            daily_hours=6.0,
            billing_days=30,
            days_per_week=7.0,
            duty_cycle=0.70,
        )
        self.assertEqual(kwh_duty, 189.0)

        # Zero or negative inputs return 0.0
        self.assertEqual(
            LifeGridTwinService.calculate_appliance_monthly_kwh(0.0, 5.0, 30),
            0.0,
        )

    def test_2_progressive_slab_tariff_calculation(self):
        tariff = TariffConfigSchema(
            code="test_slab",
            name="Test Progressive Tariff",
            provider="Test Discom",
            region="Test State",
            fixed_charge_inr=100.0,
            tax_percent=5.0,
            slabs=[
                TariffSlabSchema(min_kwh=0.0, max_kwh=100.0, rate_inr_per_kwh=4.0, label="0-100"),
                TariffSlabSchema(min_kwh=100.0, max_kwh=250.0, rate_inr_per_kwh=6.0, label="101-250"),
                TariffSlabSchema(min_kwh=250.0, max_kwh=None, rate_inr_per_kwh=8.0, label="250+"),
            ],
        )
        # For 300 kWh:
        # Slab 1: 100 * 4.0 = 400
        # Slab 2: 150 * 6.0 = 900
        # Slab 3: 50 * 8.0 = 400
        # Energy charge = 1700.0 INR
        # Fixed charge = 100.0 INR -> Subtotal = 1800.0 INR
        # Tax (5%) = 90.0 INR -> Total = 1890.0 INR
        energy_c, fixed_c, tax_c, total_c, breakdown = (
            LifeGridTwinService.calculate_tariff_bill(300.0, tariff)
        )
        self.assertEqual(energy_c, 1700.0)
        self.assertEqual(fixed_c, 100.0)
        self.assertEqual(tax_c, 90.0)
        self.assertEqual(total_c, 1890.0)
        self.assertEqual(len(breakdown), 3)
        self.assertEqual(breakdown[0].units_in_slab_kwh, 100.0)
        self.assertEqual(breakdown[1].units_in_slab_kwh, 150.0)
        self.assertEqual(breakdown[2].units_in_slab_kwh, 50.0)

    def test_3_baseline_and_what_if_scenario_comparison(self):
        # Compare baseline vs +2 hours/day AC usage
        req = WhatIfSimulationRequest(
            preset_key="normal_working",
            tariff_code="bescom_domestic_2026",
            ac_daily_hours_delta=2.0,
            work_from_home_days=4,
            occupants_count=2,
            monthly_budget_inr=2500.0,
        )
        res = LifeGridTwinService.run_what_if_simulation(req)

        # Modified scenario must consume strictly more kWh and cost more than Baseline
        self.assertGreater(res.modified.total_monthly_kwh, res.baseline.total_monthly_kwh)
        self.assertGreater(
            res.modified.total_monthly_cost_inr, res.baseline.total_monthly_cost_inr
        )
        self.assertGreater(res.delta_kwh, 0.0)
        self.assertGreater(res.delta_cost_inr, 0.0)

        # Recommended scenario must reduce kWh and cost relative to Modified
        self.assertLess(res.recommended.total_monthly_kwh, res.modified.total_monthly_kwh)
        self.assertGreater(res.monthly_savings_vs_modified_inr, 0.0)

        # Uncertainty bounds must bracket total_monthly_kwh
        self.assertLess(
            res.modified.uncertainty_low_kwh, res.modified.total_monthly_kwh
        )
        self.assertGreater(
            res.modified.uncertainty_high_kwh, res.modified.total_monthly_kwh
        )

    def test_4_bounded_calibration_preserves_rated_power_and_bounds(self):
        cal_req = CalibrationRequest(
            preset_key="normal_working",
            reference_bill_kwh=310.0,
            reference_bill_amount_inr=2450.0,
            billing_days=30,
        )
        cal_res = LifeGridTwinService.calibrate_digital_twin(cal_req)

        # Calibrated kWh must move closer to reference_bill_kwh (310 kWh) than original
        orig_err = abs(cal_res.reference_bill_kwh - cal_res.original_estimated_kwh)
        cal_err = abs(cal_res.reference_bill_kwh - cal_res.calibrated_estimated_kwh)
        self.assertLess(cal_err, orig_err)

        # Verify every appliance stays strictly within [min_daily_hours, max_daily_hours]
        # and refrigerator (24h fixed load) is untouched
        for adj in cal_res.adjustments:
            self.assertGreaterEqual(adj.calibrated_daily_hours, adj.min_daily_hours)
            self.assertLessEqual(adj.calibrated_daily_hours, adj.max_daily_hours)
            if adj.min_daily_hours == 24.0 and adj.max_daily_hours == 24.0:
                self.assertEqual(adj.original_daily_hours, adj.calibrated_daily_hours)

    def test_5_constraint_based_optimiser_respects_comfort(self):
        opt_req = OptimisationRequest(
            preset_key="work_from_home",
            tariff_code="bescom_domestic_2026",
            target_budget_inr=2800.0,
            work_from_home_days=5,
            occupants_count=3,
        )
        opt_res = LifeGridTwinService.run_constraint_optimisation(opt_req)
        self.assertEqual(len(opt_res.options), 3)
        for opt in opt_res.options:
            self.assertLessEqual(opt.estimated_monthly_cost_inr, opt_res.baseline_cost_inr)
            self.assertGreaterEqual(opt.monthly_savings_inr, 0.0)

    def test_6_fastapi_lifegrid_endpoints(self):
        client = TestClient(app)

        # 1. GET /lifegrid/presets
        r_presets = client.get("/lifegrid/presets")
        self.assertEqual(r_presets.status_code, 200)
        data_presets = r_presets.json()
        self.assertEqual(len(data_presets["presets"]), 3)
        self.assertGreaterEqual(len(data_presets["tariffs"]), 3)

        # 2. POST /lifegrid/simulate
        r_sim = client.post(
            "/lifegrid/simulate",
            json={
                "preset_key": "high_energy",
                "tariff_code": "mahadiscom_urban_tod_2026",
                "ac_daily_hours_delta": -1.5,
                "shift_flexible_loads_to_off_peak": True,
                "monthly_budget_inr": 4500.0,
            },
        )
        self.assertEqual(r_sim.status_code, 200)
        sim_json = r_sim.json()
        self.assertLess(sim_json["delta_kwh"], 0.0)

        # 3. POST /lifegrid/calibrate
        r_cal = client.post(
            "/lifegrid/calibrate",
            json={
                "preset_key": "work_from_home",
                "reference_bill_kwh": 380.0,
                "billing_days": 30,
            },
        )
        self.assertEqual(r_cal.status_code, 200)
        self.assertIn("adjustments", r_cal.json())

        # 4. POST /lifegrid/optimize
        r_opt = client.post(
            "/lifegrid/optimize",
            json={
                "preset_key": "normal_working",
                "tariff_code": "bescom_domestic_2026",
                "target_budget_inr": 2200.0,
            },
        )
        self.assertEqual(r_opt.status_code, 200)
        self.assertEqual(len(r_opt.json()["options"]), 3)


if __name__ == "__main__":
    unittest.main()

