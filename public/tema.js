try { var t = localStorage.getItem('trama-tema'); if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t; } catch (e) { /* sem armazenamento */ }
