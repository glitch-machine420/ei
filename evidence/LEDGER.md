# ei evidence ledger

| id | command | exit | sha256 |
|---|---|---|---|
| E0-001 | `npm run typecheck` | 2 | `93baa84b3ad1ad84b74a7564d936f0c757113c9eccd63ed0c803c307edb92966` |
| E0-002 | `npm run build` | 1 | `4389c93fcf5c6b2aae3bb521a0f4b66f14c416ca1b2fdf73e7817161637e9e7d` |
| E0-003 | `npm run build` | 0 | `5d7de5dea7fe8a670e6ed0e7a6bfdb81ab0f007ecf44ec7bb1e7937db4ffff5c` |
| E0-004 | `npm test` | 0 | `3c88cd4b5a532eb0fc81f59caa04c3ae9fae3b52af3f2068eb6bc076a3dbabf3` |
| E0-005 | `bash scripts/android-build.sh` | 0 | `eabc44d02910d8d95cc62dd35536fa8d4ad25b8dfd699d87e0d5a84e7d9b95c0` |
| E0-006 | `bash scripts/device-install.sh e0-launch` | 1 | `e7de78b231067b1bb716915829b73a06ca13c83445c418f14d0c442f14b4b01e` |
| E0-007 | `bash scripts/device-install.sh e0-launch` | 0 | `e9e17bc7de3423b9dc1aa08994162a753aa8b1e229f16777e93428e7e6a4f5ab` |
| E0-008 | `bash scripts/android-build.sh` | 0 | `eb18e031e9ca4dddae4feab9d992a2a921163478011eccd0889ef8116871e16e` |
| E0-009 | `bash scripts/device-install.sh e0-launch` | 0 | `d5a69f62cb91657537c91f021adb6821e2365a96a96c68d8c128ace2362b01db` |
| E0-010 | `bash scripts/device-install.sh e0-launch` | 0 | `bff9f81dca07242d4508ead9d842d7d5408e7e92a01df486752d5c88b490635c` |
| E0-011 | `bash -c \$ANDROID_HOME/build-tools/36.0.0/aapt\ dump\ badging\ artifacts/ei-twin-\*.apk\ \|\ grep\ -E\ \"\^\(package\|application-label\|application-icon-160\|sdkVersion\|targetSdkVersion\|native-code\|launchable-activity\)\"\ \;\ ls\ -l\ artifacts/\*.apk` | 0 | `9482db8ad0fec02c3b5436bfd94895a505da3963c5e67226e88330333bab8635` |
| E0-012 | `bash scripts/android-build.sh` | 0 | `6493c11f382d382d15b3ca20c021fc4e7ef4a629c4b57028352c40ce37168a70` |
| E0-013 | `bash scripts/device-install.sh gate-e0` | 137 | `31f51f91f5ea497a4b6de80d43b77e1cd74ad382701ebbc095924a6e6e72f246` |
| E0-014 | `bash scripts/device-install.sh gate-e0` | 0 | `fe53afaa97f3ca6a0c06fdc8516ee990dd1828d30a25ac783647f9dbc8e30d57` |
