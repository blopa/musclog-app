#!/usr/bin/env python3
"""Check the compiled device SDK in the main app inside a production IPA."""

import plistlib
import re
import sys
import zipfile


def check_ipa(path):
    with zipfile.ZipFile(path) as archive:
        # Do not mistake an embedded framework, extension or simulator for the main app.
        roots = [
            name for name in archive.namelist()
            if re.fullmatch(r"Payload/[^/]+\.app/Info\.plist", name)
        ]
        if len(roots) != 1:
            raise ValueError(f"Expected exactly one main app Info.plist, found {len(roots)}")
        info = plistlib.loads(archive.read(roots[0]))
        sdk = info.get("DTSDKName") if isinstance(info, dict) else None
        match = re.fullmatch(r"iphoneos([0-9]+)(?:\.[0-9]+)*", sdk) if isinstance(sdk, str) else None
        if match is None or int(match.group(1)) < 27:
            raise ValueError(f"iOS SDK 27 or later required; compiled DTSDKName is {sdk!r}")
        print(f"Compiled iOS SDK: {sdk}")


def main():
    if len(sys.argv) != 2:
        print("Usage: check-ios-ipa-sdk.py FILE.ipa", file=sys.stderr)
        return 2
    try:
        check_ipa(sys.argv[1])
    except (OSError, ValueError, zipfile.BadZipFile, plistlib.InvalidFileException) as error:
        print(f"IPA SDK verification failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
