/** Custom URL scheme registered in ios/App/App/Info.plist and the Android
 *  manifest — sign-in in a browser sheet comes back into the app through
 *  it. Apart from lib/native, so the server can use it too. */
export const APP_URL_SCHEME = "com.eloqoral.app";
export const NATIVE_AUTH_CALLBACK = `${APP_URL_SCHEME}://auth/callback`;
