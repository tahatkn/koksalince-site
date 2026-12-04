/* Menü, kaydırma efekti, görünür olunca beliren bölümler */
(function(){
  var nav=document.querySelector('.nav'),menu=document.querySelector('.menu');
  if(nav&&!nav.classList.contains('solid')){addEventListener('scroll',function(){nav.classList.toggle('scrolled',scrollY>30)},{passive:true})}
  if(menu){menu.addEventListener('click',function(){document.body.classList.toggle('menu-open');var o=document.body.classList.contains('menu-open');menu.textContent=o?'×':'☰';menu.setAttribute('aria-expanded',o)})}
  document.querySelectorAll('.links a').forEach(function(a){a.addEventListener('click',function(){document.body.classList.remove('menu-open');if(menu)menu.textContent='☰'})});
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(e){e.forEach(function(x){if(x.isIntersecting){x.target.classList.add('visible');io.unobserve(x.target)}})},{threshold:.1});
    document.querySelectorAll('.reveal').forEach(function(el){io.observe(el)});
  }else{document.querySelectorAll('.reveal').forEach(function(el){el.classList.add('visible')})}
})();

/* WhatsApp ve telefon tıklamalarını Google Ads / Analytics'e dönüşüm olarak bildir */
document.addEventListener('click',function(e){
  var a=e.target.closest&&e.target.closest('a[href*="wa.me"]');
  if(a&&typeof gtag==='function'){
    gtag('event','conversion',{'send_to':'AW-18247498879/8ZwTCP7myLMdEP_4iv1D'});
    gtag('event','whatsapp_click',{'link_url':a.href,'page':location.pathname});
  }
  var t=e.target.closest&&e.target.closest('a[href^="tel:"]');
  if(t&&typeof gtag==='function'){gtag('event','phone_click',{'page':location.pathname})}
},true);

/* Randevu formu: seçimleri WhatsApp mesajına çevirir (veri sitede saklanmaz) */
(function(){
  var f=document.getElementById('randevu-form'); if(!f) return;
  var d=f.querySelector('input[type=date]'); if(d){var t=new Date();d.min=t.toISOString().slice(0,10)}
  f.addEventListener('submit',function(e){
    e.preventDefault();
    var g=function(n){var el=f.elements[n];return el&&el.value?el.value.trim():''};
    var tarih=g('tarih'); if(tarih){var p=tarih.split('-');tarih=p[2]+'.'+p[1]+'.'+p[0]}
    var m='Merhaba, randevu almak istiyorum.\n• Hizmet: '+g('hizmet')+'\n• Tarih: '+(tarih||'Uygun ilk gün')+'\n• Saat: '+g('saat')+'\n• Kişi: '+g('kisi');
    if(g('ad')) m+='\n• Ad: '+g('ad');
    if(g('not')) m+='\n• Not: '+g('not');
    var url='https://wa.me/905327097975?text='+encodeURIComponent(m);
    if(typeof gtag==='function'){gtag('event','conversion',{'send_to':'AW-18247498879/8ZwTCP7myLMdEP_4iv1D'});gtag('event','randevu_formu',{'hizmet':g('hizmet')})}
    window.open(url,'_blank','noopener');
  });
})();

/* Şu an açık mı? (İstanbul saatiyle, her gün 12:00–00:00) */
(function(){
  var el=document.getElementById('acik-rozet'); if(!el) return;
  try{
    var s=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()).split(':');
    var h=parseInt(s[0],10)%24, en=el.dataset.dil==='en', acik=h>=12;
    el.textContent = acik ? (en?'● Open now · until 00:00':'● Şu an açığız · 00:00\'a kadar') : (en?'● Opens today at 12:00':'● Bugün 12:00\'de açılıyoruz');
    el.classList.toggle('closed',!acik); el.hidden=false;
  }catch(e){}
})();
