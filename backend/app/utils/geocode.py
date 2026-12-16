from functools import lru_cache


LOCAL_CITY_COORDS = {
    "delhi": (28.6139, 77.2090),
    "new delhi": (28.6139, 77.2090),
    "mumbai": (19.0760, 72.8777),
    "bangalore": (12.9716, 77.5946),
    "bengaluru": (12.9716, 77.5946),
    "pune": (18.5204, 73.8567),
    "jaipur": (26.9124, 75.7873),
    "lucknow": (26.8467, 80.9462),
    "hyderabad": (17.3850, 78.4867),
    "gurgaon": (28.4595, 77.0266),
    "gurugram": (28.4595, 77.0266),
    "noida": (28.5355, 77.3910),
    "faridabad": (28.4089, 77.3178),
    "chennai": (13.0827, 80.2707),
    "kolkata": (22.5726, 88.3639),
    "ahmedabad": (23.0225, 72.5714),
    "kannur": (11.8745, 75.3704),
}


def _lookup_local_coords(address):
    lowered = str(address).lower()
    for city, coords in LOCAL_CITY_COORDS.items():
        if city in lowered:
            return coords
    return None, None


@lru_cache(maxsize=256)
def _geocode_cached(cleaned_address: str):
    local_coords = _lookup_local_coords(cleaned_address)
    if local_coords != (None, None):
        return local_coords

    import requests
    import time

    url = "https://nominatim.openstreetmap.org/search"
    params = {
        "q": cleaned_address,
        "format": "json",
        "limit": 1,
    }
    headers = {
        "User-Agent": "ngo-allocation-system"
    }

    for _ in range(2):
        try:
            response = requests.get(url, params=params, headers=headers, timeout=3)
            if response.status_code != 200:
                time.sleep(0.5)
                continue
            data = response.json()
            if data:
                return float(data[0]["lat"]), float(data[0]["lon"])
        except Exception:
            break

    return None, None


def get_coordinates(address):
    if not address:
        return None, None

    cleaned_parts = [part.strip() for part in str(address).split(",") if part.strip()]
    if not cleaned_parts or (len(cleaned_parts) == 1 and cleaned_parts[0].lower() == "india"):
        return None, None

    return _geocode_cached(", ".join(cleaned_parts))