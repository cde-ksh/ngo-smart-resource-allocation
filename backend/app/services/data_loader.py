import os
import json
import pandas as pd

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# -------- Population --------
file_path = os.path.join(BASE_DIR, "data", "population_sample.json")
population_map = {}
if os.path.exists(file_path):
    with open(file_path, encoding="utf-8") as f:
        raw_pop = json.load(f)
        population_map = {str(k).strip().lower(): v for k, v in raw_pop.items()}

# -------- Rainfall --------
rainfall_path = os.path.join(BASE_DIR, "data", "rainfall.csv")
rainfall_map = {}
if os.path.exists(rainfall_path):
    rainfall_df = pd.read_csv(rainfall_path)
    rainfall_df["District"] = rainfall_df["District"].astype(str).str.strip().str.lower()
    rainfall_df["Avg_rainfall"] = pd.to_numeric(rainfall_df["Avg_rainfall"], errors="coerce")
    rainfall_grouped = rainfall_df.dropna(subset=["Avg_rainfall"]).groupby("District")["Avg_rainfall"].mean()
    rainfall_map = rainfall_grouped.to_dict()
