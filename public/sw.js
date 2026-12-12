// Service Worker for OmniDesk Push Notifications
// Place this at /public/sw.js

const CACHE_NAME = 'omnidesk-v2'
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
]

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS)
    })
  )
  self.skipWaiting()
}

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    })
  )
  self.clients.claim()
}

// Fetch event - network first, fall back to cache. A cache-first document
// strategy pins users to an old index.html whose hashed bundles no longer
// exist after a deploy, so navigation must always revalidate.
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') return

  // Skip non-http(s) requests and cross-origin API calls
  if (!event.request.url.startsWith('http')) return
  if (new URL(event.request.url).origin !== self.location.origin) return

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse.ok) {
          const responseClone = networkResponse.clone()
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone)
          })
        }
        return networkResponse
      })
      .catch(() => caches.match(event.request).then((cached) => cached || Response.error()))
  )
})

// Push notification event
self.addEventListener('push', (event) => {
  if (!event.data) return

  try {
    const data = event.data.json()
    
    const options: NotificationOptions = {
      body: data.message,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.notificationId || `notif-${Date.now()}`,
      data: {
        url: data.actionUrl || '/',
        notificationId: data.notificationId,
      },
      requireInteraction: data.priority === 'critical' || data.priority === 'high',
      silent: data.silent || false,
      actions: data.actionLabel && data.actionUrl ? [
        { action: 'open', title: data.actionLabel },
        { action: 'close', title: 'Dismiss' }
      ] : [],
      vibrate: data.priority === 'critical' ? [200, 100, 200] : [100, 50, 100],
      timestamp: data.timestamp || Date.now(),
    }

    event.waitUntil(
      self.registration.showNotification(data.title, options)
    )
  } catch (e) {
    console.error('Push notification error:', e)
  }
})

// Notification click event
self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  if (event.action === 'close') {
    return
  }

  const url = event.notification.data?.url || '/'
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Try to focus existing window
      for (const client of clientList) {
        if (client.url === url && 'focus' in client) {
          return client.focus()
        }
      }
      
      // Open new window
      if (clients.openWindow) {
        return clients.openWindow(url)
      }
    })
  )
)

// Notification close event
self.addEventListener('notificationclose', (event) => {
  // Track notification dismissal if needed
  console.log('Notification closed:', event.notification.tag)
})

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-notifications') {
    event.waitUntil(syncNotifications())
  }
})

async function syncNotifications() {
  // Sync any pending notifications when back online
  console.log('Syncing notifications...')
}

// Periodic background sync (if supported)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-signals') {
    event.waitUntil(checkSignals())
  }
})

async function checkSignals() {
  // Could trigger signal check from background
  console.log('Background signal check...')
}

// Message handling from main thread
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
  
  if (event.data?.type === 'SCHEDULE_NOTIFICATION') {
    scheduleNotification(event.data.notification)
  }
})

function scheduleNotification(notification: any) {
  const delay = notification.timestamp - Date.now()
  if (delay <= 0) {
    showNotification(notification)
    return
  }
  
  setTimeout(() => {
    showNotification(notification)
  }, delay)
}

function showNotification(data: any) {
  self.registration.showNotification(data.title, {
    body: data.message,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: data.notificationId,
    data: {
      url: data.actionUrl || '/',
      notificationId: data.notificationId,
    },
    requireInteraction: data.priority === 'critical' || data.priority === 'high',
    silent: data.silent || false,
  })
}