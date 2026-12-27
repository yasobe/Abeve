// The storage of a phone needs to know the server, and the app refuses to start without an environment.
process.env['EXPO_PUBLIC_APP_ENV'] ??= 'development';
