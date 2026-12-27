// Three.js r128 fallback loader & shared device flag
window.VH_IS_MOBILE = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
if (!window.THREE) {
  document.write('<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js" crossorigin="anonymous" referrerpolicy="no-referrer"><\/script>');
}
