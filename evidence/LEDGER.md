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
| E1-001 | `npm run typecheck` | 2 | `a5c0ccc5cd893c784cc7c1fde88c28fdccc491d944eefc7609828bdaf0c27356` |
| E1-002 | `npm run typecheck` | 0 | `aa42689b96ce67470bc9b61b4d2e58a7ef1e7c71e96f8057e997daef131514d5` |
| E1-003 | `npm test` | 1 | `c3f91cead56c1f4583cba21d3bf653aeea965a43ddaa871d4d48763f4d0beb3c` |
| E1-004 | `npm test` | 1 | `0e84cd415db687a9382df6a44afb2801cfb3a4093b36cca5b738094ba1ce7224` |
| E1-005 | `npm test` | 0 | `968b8bda6f7dca837e5f0904d667faad1a059eec95f21a56f056da1eae8a61a9` |
| E1-006 | `npm run build` | 0 | `d4dcd2e7d2dd47abf3fa11f5da987e8e31156d01a39ccdaad8c5ead643526847` |
| E1-007 | `bash scripts/android-build.sh` | 0 | `d19ea76b99d4de8fc45ddc7a3ec4a93f15637945e0558d686ba12c65fde227cf` |
| E1-008 | `bash scripts/device-install.sh e1-launch` | 0 | `898c087d1cc35561cf6683c6a901d54ba1443547749a2c5e8dddb32ead802e81` |
| E1-009 | `bash -c PID=\$\(adb\ -s\ 43161JEKB05998\ shell\ pidof\ com.ei.agent.test\ \|\ tr\ -d\ \"\\r\"\)\;\ echo\ \"pid=\$PID\"\;\ adb\ -s\ 43161JEKB05998\ forward\ tcp:9222\ localabstract:webview_devtools_remote_\$PID\ \>/dev/null\;\ node\ scripts/device-drive.mjs\ 9222\ evidence/device\;\ rc=\$\?\;\ adb\ -s\ 43161JEKB05998\ forward\ --remove\ tcp:9222\ \>/dev/null\;\ exit\ \$rc` | 1 | `646eaa1c38ee16ad70fca2ddf2db7e9c59e46f7cb009cb5a9bab5b6fca0786d9` |
| E1-010 | `bash -c PID=\$\(adb\ -s\ 43161JEKB05998\ shell\ pidof\ com.ei.agent.test\ \|\ tr\ -d\ \"\\r\"\)\;\ echo\ \"pid=\$PID\"\;\ adb\ -s\ 43161JEKB05998\ forward\ tcp:9222\ localabstract:webview_devtools_remote_\$PID\ \>/dev/null\;\ node\ scripts/device-drive.mjs\ 9222\ evidence/device\ 43161JEKB05998\;\ rc=\$\?\;\ adb\ -s\ 43161JEKB05998\ forward\ --remove\ tcp:9222\ \>/dev/null\;\ exit\ \$rc` | 0 | `91ce81f59a45b77c51e7fec0a02d58972824eff7e60b5f5149dcf7bd6dffbc2d` |
| E1-011 | `npm test` | 0 | `092853bdc3285539cbc053f4426d1ed55d70062c4097386528b5d794ebfb414b` |
| E1-012 | `npm run build` | 0 | `5b1ec9aff9039886e7c79ea816987179c4139788fad307165a1fb37a6f786f13` |
| E1-013 | `npm test` | 0 | `c3ee7bcfdc0bc2b9f2927910c5d8b513fceec10a889f62ba0de5d3b4cb9f7768` |
| E1-014 | `bash scripts/android-build.sh` | 0 | `2f45d330725aad80b17e289ec6284da565849f0e68c4510ecfc21fce1ac4f350` |
| E1-015 | `bash scripts/device-install.sh gate-e1` | 0 | `a50dfa812e4c5c170ac0e9c2911ddbc97407eaa478de4feb26287df98691eed8` |
| E1-016 | `bash -c PID=\$\(adb\ -s\ 43161JEKB05998\ shell\ pidof\ com.ei.agent.test\ \|\ tr\ -d\ \"\\r\"\)\;\ echo\ \"pid=\$PID\"\;\ adb\ -s\ 43161JEKB05998\ forward\ tcp:9222\ localabstract:webview_devtools_remote_\$PID\ \>/dev/null\;\ node\ scripts/device-drive.mjs\ 9222\ evidence/device\ 43161JEKB05998\;\ rc=\$\?\;\ adb\ -s\ 43161JEKB05998\ forward\ --remove\ tcp:9222\ \>/dev/null\;\ exit\ \$rc` | 0 | `f61af0011d36828f9921bf96e9e1f93fbea63d4e27b3ec3c55d8dcde985a01d7` |
| E2-001 | `npm run typecheck` | 0 | `01b43de9ff69a9867df28aa882533a285d753b0cfe79bf36184fe3167e3d3d5c` |
| E2-002 | `npm test` | 1 | `9eb457a4136038651af3fb4f5cc70dcbdb79323aa0bad56d0824cd8a437480cf` |
| E2-003 | `npx cap sync android` | 0 | `6846b96c42d18567165a0a491ae1894d7e5d21730dc388dc45e99fc626ef579a` |
| E2-004 | `bash scripts/android-build.sh --allow-dirty` | 0 | `7d8aa97f3083306c862665b464a418b52f538ef328c527d1c4e9fd02c4f816cd` |
| E2-005 | `npm test` | 0 | `206c3a4dd5ec6f67dd04697839cf883cecda7684ee4614c62f736192f8f735cd` |
| E2-006 | `bash scripts/android-build.sh` | 0 | `69e7a1eb08b7474a148e1bc4084825e176b036a0ebacd86913f3be25d20bf3f4` |
| E2-007 | `bash scripts/device-install.sh e2-launch` | 0 | `ffef33fb4d3c0b2538aebf29efa6671dbf0c616c19dc80df1ca622e3a7b3f9d7` |
| E2-008 | `bash -c node\ scripts/device-tap-text.mjs\ 43161JEKB05998\ \"\^Download\$\"\ 8000\;\ sleep\ 2\;\ node\ scripts/device-tap-text.mjs\ 43161JEKB05998\ \"\^Use\ this\ folder\$\"\ 8000\;\ sleep\ 2\;\ adb\ -s\ 43161JEKB05998\ shell\ uiautomator\ dump\ /sdcard/after.xml\ \>/dev/null\;\ adb\ -s\ 43161JEKB05998\ exec-out\ cat\ /sdcard/after.xml\ \|\ grep\ -o\ \"text=\\\"\[\^\\\"\]\*\\\"\"\ \|\ sort\ -u\ \|\ tail\ -12` | 0 | `130353e9c62a9b72964e588f4b71e5750e349b6e49580af66aea83476df65710` |
| E2-009 | `bash -c node\ scripts/device-tap-text.mjs\ 43161JEKB05998\ \"\^Allow\$\"\ 8000\;\ sleep\ 3\;\ adb\ -s\ 43161JEKB05998\ shell\ screencap\ -p\ /sdcard/e2-root.png\;\ adb\ -s\ 43161JEKB05998\ pull\ /sdcard/e2-root.png\ evidence/device/e2-root.png\ \>/dev/null\;\ PID=\$\(adb\ -s\ 43161JEKB05998\ shell\ pidof\ com.ei.agent.test\ \|\ tr\ -d\ \"\\r\"\)\;\ adb\ -s\ 43161JEKB05998\ forward\ tcp:9222\ localabstract:webview_devtools_remote_\$PID\ \>/dev/null\;\ node\ scripts/device-dom.mjs\ 9222\ \>\ evidence/device/e2-root-dom.txt\;\ cat\ evidence/device/e2-root-dom.txt` | 0 | `5e36c188b79988ebb47a9844b7fec1d8af1af563cb0383131d80d73eb9a792b7` |
| E2-010 | `npm run typecheck` | 0 | `cb14f1be78cbe2ecc19c77a5baf1a4bba09d0113d8f7024f2d7bc3b69cdc599d` |
| E2-011 | `bash scripts/android-build.sh` | 0 | `42177f183fd08ef97aac940d1971b4840e0d50f313e19b31acbf933277c5dc1e` |
| E2-012 | `bash scripts/device-install.sh e2-gate` | 0 | `ef90b61d43ace84c07ce8a972981c92a14997e0a728fb57d1bb573214674ce15` |
| E2-013 | `bash -c PID=\$\(adb\ -s\ 43161JEKB05998\ shell\ pidof\ com.ei.agent.test\ \|\ tr\ -d\ \"\\r\"\)\;\ adb\ -s\ 43161JEKB05998\ forward\ tcp:9222\ localabstract:webview_devtools_remote_\$PID\ \>/dev/null\;\ node\ scripts/device-eval.mjs\ 9222\ \"\(async\(\)=\>\{const\ out=\{\}\;\ for\ \(const\ p\ of\ \[\\x27../etc\\x27\,\\x27/etc/passwd\\x27\,\\x27a/../../b\\x27\,\\x27..%2f..\\x27\,\\x27\\\\\\\\\\\\\\\\x\\x27\,\\x27\\x27\]\)\ \{\ try\ \{\ await\ window.__eiWorkspace.list\(\{path:p\}\)\;\ out\[p\]=\\x27ALLOWED\\x27\;\ \}\ catch\(e\)\ \{\ out\[p\]=String\(e.message\|\|e\)\;\ \}\ \}\ try\ \{\ await\ window.__eiWorkspace.writeText\(\{path:\\x27../pwn.txt\\x27\,content:\\x27x\\x27\}\)\;\ out.write=\\x27ALLOWED\\x27\;\ \}\ catch\(e\)\ \{\ out.write=String\(e.message\|\|e\)\;\ \}\ const\ r=await\ window.__eiWorkspace.getRoot\(\)\;\ out.root=r.name+\\x27/\\x27+r.kind\;\ const\ l=await\ window.__eiWorkspace.list\(\{path:\\x27\\x27\}\)\;\ out.entries=l.entries.length\;\ return\ JSON.stringify\(out\,null\,1\)\;\}\)\(\)\"` | 1 | `e102b4b768991bdebb64bd0cead0b9f730250324fb58d27690eabed7b708cd5a` |
| E2-014 | `bash -c PID=\$\(adb\ -s\ 43161JEKB05998\ shell\ pidof\ com.ei.agent.test\ \|\ tr\ -d\ \"\\r\"\)\;\ adb\ -s\ 43161JEKB05998\ forward\ tcp:9222\ localabstract:webview_devtools_remote_\$PID\ \>/dev/null\;\ node\ scripts/device-eval.mjs\ 9222\ @scripts/checks/traversal-device.js` | 0 | `a58ce45c5cba18ae4fa276130762613084f6aad2639b43ca3868ffe0c9a73229` |
| E2-015 | `bash -c PID=\$\(adb\ -s\ 43161JEKB05998\ shell\ pidof\ com.ei.agent.test\ \|\ tr\ -d\ \"\\r\"\)\;\ adb\ -s\ 43161JEKB05998\ forward\ tcp:9222\ localabstract:webview_devtools_remote_\$PID\ \>/dev/null\;\ node\ scripts/device-eval.mjs\ 9222\ @scripts/checks/trash-device.js` | 0 | `e628c437441fe031380831f8b50a8275b84e93967469be9e85c2f827f28deda9` |
