# Reliable reminders: implementation choices

A browser PWA cannot guarantee that code will run while the app is closed. Notification Triggers can ask a supporting browser to display a scheduled notification, but support and delivery are controlled by the browser and operating system.

## Web Push with a small backend

1. Add a backend endpoint that creates and stores each browser's Push API subscription; protect it with the app's account or device identity.
2. Generate VAPID keys and keep the private key only on the server.
3. Store reminder schedules and subscriptions in a database. Run a queue or scheduled worker that finds due reminders and sends Web Push requests.
4. Add a `push` handler to the service worker to display the payload, and a `notificationclick` handler to open the relevant task.
5. Handle expired subscriptions, retries, time zones, cancellations, and delivery failures. Deploy and monitor the backend.

This works across supported browsers and devices but requires a reachable server, subscription management, and ongoing operations. Push delivery is still best-effort.

## Capacitor wrapper with local notifications

1. Add Capacitor to the existing React/Vite project and configure iOS and Android native projects.
2. Install and configure the Capacitor Local Notifications plugin; request permission at a clear user action.
3. Translate saved tasks and reminders into native local notification schedules. Cancel or update native notifications when a reminder changes or is deleted.
4. Handle notification taps with a deep link into the corresponding task, then build, sign, and distribute the native apps.

The operating system owns scheduled local notifications, so reminders can work offline without a backend. This requires native builds, platform-specific permission handling, and app-store distribution; the browser PWA remains subject to browser limitations.

## Recommendation

For dependable offline reminders on phones, choose **Capacitor with local notifications**. Choose **Web Push** instead if reminders must reach multiple devices or users without installing a native app, and a backend is acceptable. Neither option is implemented here pending your choice.
