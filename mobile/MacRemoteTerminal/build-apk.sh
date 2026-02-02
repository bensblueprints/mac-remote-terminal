#!/bin/bash

echo "=========================================="
echo "   Mac Remote Terminal - APK Builder"
echo "=========================================="
echo ""

# Check for Java
if ! command -v java &> /dev/null; then
    echo "Java is not installed. Installing via brew..."
    if command -v brew &> /dev/null; then
        brew install openjdk@17
        export JAVA_HOME=/opt/homebrew/opt/openjdk@17
        export PATH="$JAVA_HOME/bin:$PATH"
    else
        echo "Please install Java JDK 17 manually:"
        echo "  - Download from: https://adoptium.net/"
        echo "  - Or install via brew: brew install openjdk@17"
        exit 1
    fi
fi

# Check for Android SDK
if [ -z "$ANDROID_HOME" ]; then
    echo "Android SDK not found."
    echo "Please install Android Studio or set ANDROID_HOME."
    echo ""
    echo "Quick setup:"
    echo "  1. Install Android Studio from: https://developer.android.com/studio"
    echo "  2. Open Android Studio and install SDK via Settings > SDK Manager"
    echo "  3. Set ANDROID_HOME: export ANDROID_HOME=~/Library/Android/sdk"
    echo ""
    echo "Alternatively, use EAS Build (cloud):"
    echo "  npx eas build --platform android --profile preview"
    exit 1
fi

echo "Building APK..."
cd android && ./gradlew assembleRelease

if [ $? -eq 0 ]; then
    APK_PATH="android/app/build/outputs/apk/release/app-release.apk"
    echo ""
    echo "=========================================="
    echo "   APK Built Successfully!"
    echo "=========================================="
    echo ""
    echo "APK Location: $APK_PATH"
    echo ""
    echo "To install on your phone:"
    echo "  adb install $APK_PATH"
    echo ""
    echo "Or transfer the APK file to your device."
else
    echo "Build failed. Check the errors above."
    exit 1
fi
