import csv
import json
import os
from collections import defaultdict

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
    sums = defaultdict(float)
    counts = defaultdict(int)
    with open(rainfall_path, encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            district = (row.get("District") or "").strip().lower()
            raw_val = row.get("Avg_rainfall")
            if not district or raw_val is None:
                continue
            try:
                val = float(raw_val)
            except ValueError:
                continue
            sums[district] += val
            counts[district] += 1
    rainfall_map = {d: sums[d] / counts[d] for d in sums}
