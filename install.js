(()=>{
  const b=document.getElementById('installBtn'), ua=navigator.userAgent;
  const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  let ask=null;
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
  if(installed) return;
  b.hidden=!(ios||/Android/.test(ua));
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;b.hidden=false;});
  addEventListener('appinstalled',()=>b.hidden=true);
  b.onclick=async()=>{
    if(ask){ask.prompt();await ask.userChoice;ask=null;return;}
    alert(ios?'Mở trang bằng Safari, bấm nút Chia sẻ, rồi chọn "Thêm vào MH chính".'
             :'Mở trang bằng Chrome, bấm menu ⋮, rồi chọn "Cài đặt ứng dụng" hoặc "Thêm vào màn hình chính".');
  };
})();
