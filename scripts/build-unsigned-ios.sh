#!/usr/bin/env bash
# Runs on the EAS macOS builder. Sign the resulting IPA with Sideloadly on Windows.
set -euo pipefail

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This script requires macOS and Xcode. Use the EAS sideload profile from Windows." >&2
  exit 1
fi

project_root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$project_root"
shopt -s nullglob
workspaces=(ios/*.xcworkspace)
if [[ ${#workspaces[@]} -ne 1 ]]; then
  echo "Expected one iOS workspace after Expo prebuild and pod install." >&2
  exit 1
fi

output_dir="$project_root/dist/unsigned-ios"
mkdir -p "$output_dir"
xcodebuild \
  -workspace "${workspaces[0]}" \
  -scheme SpinForGood \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -derivedDataPath "$output_dir/DerivedData" \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY= \
  build

app_path="$output_dir/DerivedData/Build/Products/Release-iphoneos/SpinForGood.app"
if [[ ! -f "$app_path/Info.plist" || ! -s "$app_path/main.jsbundle" ]]; then
  echo "The device app or its bundled JavaScript is missing; no IPA was packaged." >&2
  exit 1
fi

# A unique staging directory avoids including stale files when running again.
staging_dir="$(mktemp -d "${TMPDIR:-/tmp}/spinforgood-ipa.XXXXXX")"
trap 'rm -rf -- "$staging_dir"' EXIT
mkdir -p "$staging_dir/Payload"
ditto "$app_path" "$staging_dir/Payload/SpinForGood.app"
ditto -c -k --keepParent "$staging_dir/Payload" "$output_dir/SpinForGood-unsigned.ipa"
echo "Unsigned IPA: $output_dir/SpinForGood-unsigned.ipa"
echo "Sign and install with a free Apple Account in Sideloadly; this IPA cannot install directly."
