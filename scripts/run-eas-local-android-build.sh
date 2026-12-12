#!/usr/bin/env bash

set -euo pipefail

profile="${1:?Usage: $0 <profile> [--load-dotenv] [eas build options...]}"
shift

if [[ "${1:-}" == "--load-dotenv" ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
  shift
fi

# EAS cloud builds use the Node version pinned in eas.json; a local build uses
# whatever `node` is on PATH. Use the .nvmrc major (through nvm when the active
# Node differs) so `npm ci` and Metro behave as they do in the cloud.
wanted_node_major="$(tr -d '[:space:]v' < .nvmrc)"
node_major() {
  node -v 2>/dev/null | sed -nE 's/^v([0-9]+).*/\1/p'
}

if [[ "$(node_major)" != "$wanted_node_major" ]]; then
  nvm_sh="${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  if [[ -s "$nvm_sh" ]]; then
    # nvm.sh is not written for `set -u`.
    set +u
    # shellcheck disable=SC1090
    source "$nvm_sh"
    nvm use --silent "$wanted_node_major" >/dev/null 2>&1 || true
    set -u
  fi
  if [[ "$(node_major)" != "$wanted_node_major" ]]; then
    echo "error: this project needs Node $wanted_node_major (see .nvmrc); found $(node -v 2>/dev/null || echo none)." >&2
    echo "Install it with: nvm install $wanted_node_major" >&2
    exit 1
  fi
fi
echo "Using Node $(node -v)"

# SDK 58 generates Gradle 9.4.1, which supports Java 17 through 26.
# Prefer an explicitly selected supported JDK, then an installed LTS JDK.
java_major() {
  "$1/bin/java" -version 2>&1 | sed -nE '1s/.*version "([0-9]+).*/\1/p'
}

is_supported_jdk() {
  # An empty path would test /bin/java, which exists on merged-/usr distros
  # (Fedora) and would leave JAVA_HOME unset.
  [[ -n "$1" && -x "$1/bin/java" ]] || return 1
  local major
  major="$(java_major "$1")"
  [[ "$major" =~ ^[0-9]+$ && "$major" -ge 17 && "$major" -le 26 ]]
}

if ! is_supported_jdk "${JAVA_HOME:-}"; then
  found_jdk=""
  for candidate in "$HOME"/.jdks/jdk-17* "$HOME"/.jdks/jdk-21* /usr/lib/jvm/java-17-* /usr/lib/jvm/java-21-*; do
    if is_supported_jdk "$candidate"; then
      found_jdk="$candidate"
      break
    fi
  done
  if [[ -z "$found_jdk" ]]; then
    echo "error: Android builds need a supported JDK between 17 and 26." >&2
    echo "Install one under ~/.jdks, e.g. an Eclipse Temurin 17 tarball from https://adoptium.net" >&2
    exit 1
  fi
  export JAVA_HOME="$found_jdk"
fi
export PATH="$JAVA_HOME/bin:$PATH"
echo "Using JAVA_HOME=$JAVA_HOME (Java $(java_major "$JAVA_HOME"))"

# The EAS working copy has no local.properties, so Gradle needs ANDROID_HOME.
# Fall back to Android Studio's default SDK location.
if [[ -z "${ANDROID_HOME:-}" ]]; then
  ANDROID_HOME="${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}"
fi
if [[ ! -d "$ANDROID_HOME/platforms" ]]; then
  echo "error: Android SDK not found at $ANDROID_HOME; set ANDROID_HOME." >&2
  exit 1
fi
export ANDROID_HOME
echo "Using ANDROID_HOME=$ANDROID_HOME"

# Keep the build and Gradle cache on the same filesystem. Native Android builds
# can then hard-link cached libraries instead of copying many gigabytes to /tmp.
working_root="${EAS_LOCAL_BUILD_ROOT:-${HOME}/eas-local-builds}"
mkdir -p "$working_root"
working_dir="$(mktemp -d -p "$working_root" eas-build-XXXXXXXX)"
export EAS_LOCAL_BUILD_WORKINGDIR="$working_dir"

# EAS normally removes the whole directory. This only cleans up an empty shell
# if EAS exits before registering its own cleanup handler.
trap 'rmdir "$working_dir" 2>/dev/null || true' EXIT

# The committed Gradle settings fit the small free EAS worker. EAS passes this shell's environment
# to Gradle, so a bigger machine can compile more at once.
cores="$(nproc 2>/dev/null || echo 0)"
memory_gb="$(awk '/^MemTotal/ { print int($2 / 1048576) }' /proc/meminfo 2>/dev/null || echo 0)"
if [[ "${cores:-0}" -ge 8 && "${memory_gb:-0}" -ge 32 ]]; then
  default_workers=3
  default_compile_jobs=4
else
  default_workers=2
  default_compile_jobs=2
fi
workers="${MUSCLOG_GRADLE_WORKERS:-$default_workers}"
compile_jobs="${MUSCLOG_NATIVE_COMPILE_JOBS:-$default_compile_jobs}"
export GRADLE_OPTS="${GRADLE_OPTS:-} -Dorg.gradle.workers.max=$workers"
export ORG_GRADLE_PROJECT_musclogNativeCompileJobs="$compile_jobs"
echo "Using $workers Gradle workers with $compile_jobs C++ compile jobs each"

# Each build runs in a new directory, so ccache has to ignore where the sources are.
if command -v ccache >/dev/null 2>&1; then
  export CMAKE_C_COMPILER_LAUNCHER=ccache
  export CMAKE_CXX_COMPILER_LAUNCHER=ccache
  export CCACHE_BASEDIR="$working_dir"
  export CCACHE_NOHASHDIR=true
  export CCACHE_SLOPPINESS=pch_defines,time_macros,include_file_mtime,include_file_ctime
  echo "Using ccache for native code"
else
  echo "warning: ccache is not installed, so all native code compiles from scratch." >&2
fi

eas build --platform android --profile "$profile" --local "$@"
