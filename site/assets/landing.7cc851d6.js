(function(){
  var d=document, root=d.documentElement;
  root.classList.add('js');
  var NS='http://www.w3.org/2000/svg', CURVE='cubic-bezier(0.22,1,0.36,1)';
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  function $(s){return d.querySelector(s)}
  function all(s){return Array.prototype.slice.call(d.querySelectorAll(s))}

  function menu(){
    var t=$('#toggle'), p=$('#panel'), rest=[$('main'),$('footer')];
    function set(open){
      t.setAttribute('aria-expanded',open);
      t.setAttribute('aria-label',open?'Close menu':'Open menu');
      p.classList.toggle('open',open);
      d.body.style.overflow=open?'hidden':'';
      rest.forEach(function(e){e.inert=open});
    }
    t.addEventListener('click',function(){set(t.getAttribute('aria-expanded')!=='true')});
    p.addEventListener('click',function(e){if(e.target.closest('a'))set(false)});
    d.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&p.classList.contains('open')){set(false);t.focus()}
    });
    window.matchMedia('(min-width:900px)').addEventListener('change',function(m){if(m.matches)set(false)});
  }

  function diagram(){
    var stage=$('#stage'), svg=$('#threads'), hub=$('#hub'), ei=$('#endI'), ec=$('#endC');
    var wide=window.matchMedia('(min-width:1000px)');
    var cur={i:13,c:19}, paths={i:[],c:[]}, timer=null, turn=0, inView=false, paused=false;

    function make(tag,attrs){
      var e=d.createElementNS(NS,tag);
      for(var k in attrs)e.setAttribute(k,attrs[k]);
      return e;
    }
    function side(k,n,fresh){
      var W=stage.clientWidth,H=stage.clientHeight,nodes=[];
      var hx=hub.offsetLeft,hy=hub.offsetTop,hw=hub.offsetWidth,hh=hub.offsetHeight;
      paths[k]=[];
      for(var j=0;j<n;j++){
        var t=n>1?j/(n-1):.5, b=Math.pow(2*t-1,2), x,y,ex,ey,c1,c2;
        if(wide.matches){
          y=12+t*(H-24);
          x=k==='i'?ei.offsetLeft+ei.offsetWidth+24+b*40:ec.offsetLeft-24-b*40;
          ex=k==='i'?hx:hx+hw; ey=hy+hh/2;
          var mx=(x+ex)/2; c1=mx+' '+y; c2=mx+' '+ey;
        }else{
          x=8+t*(W-16);
          y=k==='i'?ei.offsetTop+ei.offsetHeight+24:ec.offsetTop-24;
          ex=hx+hw/2; ey=k==='i'?hy:hy+hh;
          var my=(y+ey)/2; c1=x+' '+my; c2=ex+' '+my;
        }
        /* indicators run into the hub, controls run out of it */
        var path=k==='i'
          ?'M'+x+' '+y+' C'+c1+' '+c2+' '+ex+' '+ey
          :'M'+ex+' '+ey+' C'+c2+' '+c1+' '+x+' '+y;
        var line=make('path',{d:path,'class':k==='i'?'t-flag':'t-ctl'});
        var dot=make('circle',{cx:x,cy:y,r:wide.matches?5:4,'class':k==='i'?'n-flag':'n-ctl'});
        svg.appendChild(line); nodes.push(dot); paths[k].push(line);
        if(fresh&&line.animate){
          var o={duration:600,delay:j*28+(k==='c'?240:0),easing:CURVE,fill:'backwards'};
          line.animate([{opacity:0},{opacity:1}],o);
          dot.animate([{opacity:0},{opacity:1}],o);
        }
      }
      nodes.forEach(function(e){svg.appendChild(e)});
    }
    function draw(fresh){
      svg.setAttribute('viewBox','0 0 '+stage.clientWidth+' '+stage.clientHeight);
      svg.textContent='';
      side('i',cur.i,fresh); side('c',cur.c,fresh);
    }
    function pulse(){
      var k=turn++%2?'c':'i', set=paths[k];
      if(!set.length)return;
      var p=set[Math.floor(Math.random()*set.length)], len=p.getTotalLength(), fr=[];
      for(var s=0;s<=20;s++){
        var q=p.getPointAtLength(len*s/20);
        fr.push({transform:'translate('+q.x+'px,'+q.y+'px)',opacity:s===20?0:1});
      }
      var c=make('circle',{r:4,opacity:0,'class':k==='i'?'n-flag':'n-ctl'});
      svg.appendChild(c);
      c.animate(fr,{duration:1800,easing:CURVE}).onfinish=function(){c.remove()};
    }
    function sync(){
      var go=inView&&!paused&&!reduce.matches&&!!svg.animate;
      if(go&&!timer)timer=setInterval(pulse,380);
      if(!go&&timer){clearInterval(timer);timer=null}
    }
    var tabs=all('#tabs button');
    tabs.forEach(function(b){
      b.addEventListener('click',function(){
        tabs.forEach(function(o){o.setAttribute('aria-pressed',o===b)});
        cur={i:+b.dataset.i,c:+b.dataset.c};
        $('#hubName').textContent=b.textContent;
        $('#numI').textContent=cur.i; $('#numC').textContent=cur.c;
        ['#hubName','#numI','#numC'].forEach(function(s){
          var e=$(s); e.classList.remove('swap'); void e.offsetWidth; e.classList.add('swap');
        });
        draw(true);
      });
    });
    var pb=$('#pause');
    pb.addEventListener('click',function(){
      paused=!paused; pb.setAttribute('aria-pressed',paused); sync();
    });
    reduce.addEventListener('change',sync);
    draw(true);
    if('ResizeObserver' in window){
      var first=true, ro=new ResizeObserver(function(){if(first){first=false;return}draw(false)});
      ro.observe(stage); ro.observe(hub);
    }
    new IntersectionObserver(function(es){inView=es[es.length-1].isIntersecting;sync()}).observe(stage);
  }

  function dots(){
    all('.rows li').forEach(function(li){
      var box=li.querySelector('.dots'), n=+li.dataset.n;
      for(var j=0;j<n;j++){var i=d.createElement('i');i.style.setProperty('--i',j);box.appendChild(i)}
    });
    all('.grid-card tbody tr').forEach(function(tr,r){
      Array.prototype.forEach.call(tr.querySelectorAll('.cell'),function(c,k){c.style.setProperty('--i',r+k)});
    });
  }

  function tagline(){
    var box=$('#tagline'), words=[];
    all('#tagline .ln').forEach(function(ln){
      var parts=ln.textContent.trim().split(/\s+/); ln.textContent='';
      parts.forEach(function(w,j){
        var s=d.createElement('span'); s.className='w'; s.textContent=w;
        ln.appendChild(s); if(j<parts.length-1)ln.appendChild(d.createTextNode(' '));
        words.push(s);
      });
    });
    if(reduce.matches){words.forEach(function(w){w.classList.add('on')});return}
    var queued=false, near=false;
    function paint(){
      queued=false;
      var vh=window.innerHeight, p=(vh*.8-box.getBoundingClientRect().top)/(vh*.45);
      var lit=Math.floor(p*words.length);
      words.forEach(function(w,j){if(j<lit)w.classList.add('on')});
    }
    function ask(){if(!queued&&near){queued=true;requestAnimationFrame(paint)}}
    new IntersectionObserver(function(es){near=es[es.length-1].isIntersecting;if(!near&&es[es.length-1].boundingClientRect.top<0)words.forEach(function(w){w.classList.add('on')});ask()}).observe(box);
    window.addEventListener('scroll',ask,{passive:true});
  }

  function reveals(){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}});
    },{threshold:.12,rootMargin:'0px 0px -6% 0px'});
    all('.reveal').forEach(function(e){io.observe(e)});
    var links=all('.links a');
    var spy=new IntersectionObserver(function(es){
      es.forEach(function(e){
        links.forEach(function(a){
          if(a.getAttribute('href')==='#'+e.target.id){
            if(e.isIntersecting)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');
          }
        });
      });
    },{rootMargin:'-45% 0px -50% 0px'});
    links.forEach(function(a){var s=$(a.getAttribute('href'));if(s)spy.observe(s)});
  }

  function init(){
    try{reveals();dots();tagline();menu();diagram()}
    catch(err){root.classList.remove('js')}
  }
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
})();
