#!/usr/bin/env bash
# Builds target/sftools.msix, the package to upload to the Microsoft Store. Runs in WSL
set -euo pipefail

cd "$(dirname "$0")"

# Microsoft's packing tools, taken from their NuGet package so that no Windows SDK has to be installed
TOOLS_VERSION=10.0.28000.3231
TOOLS_SHA256=8a4264ae5b6294fbe74718f954fe276a5ee88c0df2b2483a6e5f53ce2be963d0
TOOLS_FOLDER=bin/10.0.28000.0/x64

archive=target/tools/buildtools-$TOOLS_VERSION.nupkg
tools=target/tools/$TOOLS_VERSION

if [ ! -f "$tools/$TOOLS_FOLDER/makeappx.exe" ]; then
  mkdir -p target/tools

  if [ ! -f "$archive" ]; then
    curl -sSL -o "$archive" "https://api.nuget.org/v3-flatcontainer/microsoft.windows.sdk.buildtools/$TOOLS_VERSION/microsoft.windows.sdk.buildtools.$TOOLS_VERSION.nupkg"
  fi

  echo "$TOOLS_SHA256  $archive" | sha256sum -c -

  unzip -q -o "$archive" "$TOOLS_FOLDER/*" -d "$tools"
fi

cargo build --release --target x86_64-pc-windows-gnu

# The Store keeps the fourth number of the package version for itself, it has to be 0
version=$(sed -n 's/^version = "\(.*\)"/\1/p' Cargo.toml | head -n 1)

rm -rf target/store target/sftools.msix target/priconfig.xml
mkdir -p target/store

cp -r store/. target/store/
cp target/x86_64-pc-windows-gnu/release/sftools.exe target/x86_64-pc-windows-gnu/release/sftools.dll target/store/
sed -i "s/ Version=\"[^\"]*\"/ Version=\"$version.0\"/" target/store/AppxManifest.xml

makepri=$tools/$TOOLS_FOLDER/makepri.exe
makeappx=$tools/$TOOLS_FOLDER/makeappx.exe

"$makepri" createconfig /cf "$(wslpath -w target)\\priconfig.xml" /dq en-US /o

# Without this the icons are split over several resource files, which only works for bundles
sed -i '/<packaging>/,/<\/packaging>/d' target/priconfig.xml

if grep -q "packaging" target/priconfig.xml; then
  echo "Could not remove the packaging section from target/priconfig.xml" >&2
  exit 1
fi

"$makepri" new /pr "$(wslpath -w target/store)" /cf "$(wslpath -w target/priconfig.xml)" /mn "$(wslpath -w target/store/AppxManifest.xml)" /of "$(wslpath -w target/store)\\resources.pri" /o

# The Store signs the package itself, so it stays unsigned
"$makeappx" pack /o /h SHA256 /d "$(wslpath -w target/store)" /p "$(wslpath -w target)\\sftools.msix"

echo "Package: $(wslpath -w target)\\sftools.msix"
