#!/bin/sh
# Xcode build phase "Check which site the app loads". A test app (scheme
# "Eloq PRUEBA", 1.0.9) must load a Vercel preview, and a store app (scheme
# "App") must load eloq-oral.com. Anything else stops the build, so an app
# that loads a preview can't be archived as the one Apple reviews.
CONFIG="${SRCROOT}/App/capacitor.config.json"

fail() {
  echo "error: $1"
  exit 1
}

# Running from Xcode on a cable (Debug) is free: nothing is uploaded.
[ "$CONFIGURATION" = "Debug" ] && exit 0

[ -f "$CONFIG" ] || fail "Falta preparar la app. En la Terminal: npm run ios:prueba (prueba) o npm run ios:tienda (la de Apple)."
URL=$(plutil -extract server.url raw -o - "$CONFIG") || fail "No se puede leer $CONFIG."

if [ "$CONFIGURATION" = "Prueba" ]; then
  case "$URL" in
    https://*.vercel.app/*) ;;
    *) fail "Esta es la app de PRUEBA, pero carga $URL. En la Terminal: npm run ios:prueba" ;;
  esac
  case "$MARKETING_VERSION" in
    1.0.*) ;;
    *) fail "La app de PRUEBA tiene que ser la 1.0.x, no la $MARKETING_VERSION: así Apple no deja elegirla para la 1.1." ;;
  esac
else
  [ "$URL" = "https://eloq-oral.com" ] || fail "Esta es la app para APPLE, pero carga una web de prueba. En la Terminal: npm run ios:tienda"
  if grep -q "vercel.app" "$CONFIG"; then
    fail "Esta es la app para APPLE, pero su configuración nombra una web de prueba. En la Terminal: npm run ios:tienda"
  fi
fi
