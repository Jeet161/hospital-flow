# HospitalFlow Wait Prediction Model Evaluation Report

- **Evaluation Date**: 2026-11-28T12:16:57.734Z
- **Dataset**: 30-day synthetic hospital throughput (1950 records, 70/30 time-split)
- **Baseline MAE (Department Median)**: 1.496 minutes
- **Prediction Model MAE (Hour-of-Day Shrinkage)**: 1.299 minutes
- **Delta Improvement**: 13.14%
- **Status**: QUALIFIED - Beats baseline by >= 5.0% threshold

> [!NOTE]
> Synthetic demonstration data. As specified in Section 7, production defaults to the pure mathematical median baseline to ensure honest, deterministic wait estimates.
