import argparse
import subprocess
import json
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlparse

HOST = "pdfmachine.pro"
BASE_URL = f"https://{HOST}"
KEY = "c51f3d74931b14811cf436993a6e5e2a"
KEY_URL = f"{BASE_URL}/{KEY}.txt"
SITEMAP = f"{BASE_URL}/sitemap.xml"
ENDPOINT = "https://api.indexnow.org/indexnow"

def fetch_url(url):
    # Fetch public website resources using curl.
    try:
        return subprocess.check_output([
            "curl",
            "--fail",
            "--silent",
            "--show-error",
            "--location",
            "--max-time", "30",
            url
        ])
    except subprocess.CalledProcessError as error:
        raise SystemExit(
            f"ERROR: Unable to fetch {url} (curl exit code {error.returncode})"
        )


parser = argparse.ArgumentParser()
parser.add_argument("--submit", action="store_true")
parser.add_argument("--urls", nargs="+")
args = parser.parse_args()

# Verify the local key file.
root = Path(__file__).resolve().parents[1]
key_file = root / "public" / f"{KEY}.txt"

if not key_file.exists() or key_file.read_text().strip() != KEY:
    raise SystemExit("ERROR: Invalid local IndexNow key file.")

# Fetch URLs from the sitemap or use explicitly selected URLs.
if args.urls:
    urls = args.urls
else:
    sitemap = ET.fromstring(fetch_url(SITEMAP))

    namespace = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}

    urls = [
        item.text.strip()
        for item in sitemap.findall("s:url/s:loc", namespace)
        if item.text
    ]

urls = list(dict.fromkeys(
    url for url in urls
    if urlparse(url).netloc == HOST
    and urlparse(url).scheme == "https"
))

if not urls:
    raise SystemExit("ERROR: No valid URLs found.")

if len(urls) > 10000:
    raise SystemExit("ERROR: Too many URLs in one request.")

payload = {
    "host": HOST,
    "key": KEY,
    "keyLocation": KEY_URL,
    "urlList": urls
}

print(f"Total URLs: {len(urls)}")

for url in urls:
    print(url)

# Prevent accidental submissions during testing.
if not args.submit:
    print("\nPASS: Dry run completed.")
    print("No URLs submitted.")
    raise SystemExit(0)

# Verify the production key before submission.
live_key = fetch_url(KEY_URL).decode("utf-8").strip()

if live_key != KEY:
    raise SystemExit("ERROR: Production key verification failed.")

request = urllib.request.Request(
    ENDPOINT,
    data=json.dumps(payload).encode("utf-8"),
    headers={"Content-Type": "application/json; charset=utf-8"},
    method="POST"
)

try:
    with urllib.request.urlopen(request, timeout=30) as response:
        print(f"\nIndexNow HTTP status: {response.status}")

        if response.status == 200:
            print("SUCCESS: URLs submitted.")
        elif response.status == 202:
            print("ACCEPTED: Key verification pending.")

except urllib.error.HTTPError as error:
    print(f"ERROR: HTTP {error.code}")
    print(error.read().decode("utf-8", errors="replace"))
    raise SystemExit(1)
