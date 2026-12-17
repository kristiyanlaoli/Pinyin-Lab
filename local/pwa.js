if('serviceWorker' in navigator&&window.isSecureContext){navigator.serviceWorker.register('/sw.js').catch(e=>console.warn('PWA registration unavailable:',e.message));}
