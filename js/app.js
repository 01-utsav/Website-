/**
 * @file js/app.js
 * @description Main client-side script driving interactive features, page animations,
 * form validation, accessibility preferences (motion toggles), and project details modals.
 * Integrates optional Motion One library animations with vanilla CSS fallbacks.
 */

(function(){
  'use strict';

  /*
   * ==========================================================================
   * UTILITIES & ENVIRONMENT DETECTION
   * ==========================================================================
   */
  
  // DOM selectors helpers
  const qs = (s, ctx) => (ctx||document).querySelector(s);
  const qsa = (s, ctx) => Array.from((ctx||document).querySelectorAll(s));
  
  // Check OS motion accessibility preferences
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  
  // Check if animations are allowed by system preferences & user overrides
  const motionEnabled = () => !prefersReduced && !document.body.classList.contains('motion-off');

  // Update footer copyright year dynamically
  const yearEl = qs('#year'); 
  if(yearEl) yearEl.textContent = new Date().getFullYear();

  /*
   * ==========================================================================
   * ACCESSIBILITY: MOTION PREFERENCE MANAGER
   * ==========================================================================
   * Allows users to manually disable/enable animations. Saves preferences in localStorage.
   */
  const motionToggleButton = qs('.accessibility-toggle');
  
  const updateMotionButton = () => {
    if(!motionToggleButton) return;
    const motionOn = motionEnabled();
    motionToggleButton.textContent = prefersReduced ? 'Motion: Reduced' : `Motion: ${motionOn ? 'On' : 'Off'}`;
    motionToggleButton.setAttribute('aria-pressed', String(!motionOn));
    motionToggleButton.disabled = prefersReduced;
    
    if(prefersReduced) motionToggleButton.setAttribute('aria-disabled','true');
    else motionToggleButton.removeAttribute('aria-disabled');
  };

  // Restore stored user preference
  const storedMotion = localStorage.getItem('motion-preference');
  if(storedMotion === 'off' && !prefersReduced){ 
    document.body.classList.add('motion-off'); 
  }
  updateMotionButton();

  if(motionToggleButton && !prefersReduced){
    motionToggleButton.addEventListener('click', ()=>{
      document.body.classList.toggle('motion-off');
      const motionOn = motionEnabled();
      localStorage.setItem('motion-preference', motionOn ? 'on' : 'off');
      updateMotionButton();
    });
  }

  /*
   * ==========================================================================
   * MOBILE NAVIGATION MENU
   * ==========================================================================
   */
  const navToggle = qs('.nav-toggle');
  const navMenu = qs('#nav-menu');
  
  if(navToggle){
    navToggle.addEventListener('click', function(){
      const expanded = this.getAttribute('aria-expanded') === 'true';
      this.setAttribute('aria-expanded', String(!expanded));
      navMenu.style.display = expanded ? '' : 'flex';
    });
  }

  /*
   * ==========================================================================
   * NAVIGATION & SCROLL TRACKING
   * ==========================================================================
   */

  // Smooth scroll configuration for page anchor links
  document.addEventListener('click', function(e){
    const a = e.target.closest('a[href^="#"]');
    if(a && a.getAttribute('href')!="#"){
      e.preventDefault();
      const id = a.getAttribute('href');
      const el = document.querySelector(id);
      if(el){ el.scrollIntoView({behavior:'smooth',block:'start'}); }
      
      // Auto-collapse mobile navigation overlay on anchor click
      if(window.innerWidth < 760 && navMenu && navMenu.style.display === 'flex'){
        navMenu.style.display = '';
        navToggle && navToggle.setAttribute('aria-expanded','false');
      }
    }
  });

  // Global Page Scroll Progress Tracker
  const progressBar = qs('#scroll-progress .progress-bar');
  if(progressBar){
    const update = ()=>{
      const h = document.documentElement;
      const total = h.scrollHeight - h.clientHeight;
      const pct = total ? (window.scrollY/total)*100 : 0;
      progressBar.style.width = pct + '%';
    };
    window.addEventListener('scroll', () => { window.requestAnimationFrame(update); });
    update();
    
    // Quick shortcut: click progress bar wrapper to scroll back to top
    qs('#scroll-progress') && qs('#scroll-progress').addEventListener('click', ()=>window.scrollTo({top:0,behavior:'smooth'}));
  }

  // Active section indicator: Tracks visible section ID to toggle active CSS class on corresponding nav item
  (function sectionSpy(){
    const navLinks = qsa('.nav-menu a');
    const sections = qsa('main section[id]');
    if(!navLinks.length || !sections.length) return;
    
    const map = {};
    navLinks.forEach(a=>{ 
      const href = a.getAttribute('href'); 
      if(href && href.startsWith('#')) map[href.slice(1)] = a; 
    });
    
    const secIO = new IntersectionObserver(entries=>{
      entries.forEach(ent=>{
        const id = ent.target.id; 
        const link = map[id];
        if(ent.isIntersecting){ 
          navLinks.forEach(n=>n.classList.remove('active')); 
          link && link.classList.add('active'); 
        }
      });
    },{threshold:0.45});
    sections.forEach(s=>secIO.observe(s));
  })();

  /*
   * ==========================================================================
   * MICRO-ANIMATIONS & INTERSECTION ANIMATORS
   * ==========================================================================
   */

  // Typing effect on hero subtitle
  (function typingEffect(){
    const el = qs('.hero-subtitle');
    if(!el || !motionEnabled()) return;
    
    const text = el.textContent.trim();
    el.textContent = '';
    let i=0;
    const speed = 40;
    
    function tick(){
      if(i<=text.length){ 
        el.textContent = text.slice(0,i++); 
        setTimeout(tick,speed + Math.random()*20); 
      }
    }
    window.setTimeout(tick, 600); // Trigger slightly after page load
  })();

  // Intersection reveal and stagger triggers (Falls back to CSS class overrides if Motion One script is missing)
  const motionAvailable = typeof window.motion !== 'undefined';
  const revealElems = qsa('.project-card, .service-card, .timeline-item, .card, .profile-info');
  
  const revealIO = new IntersectionObserver((entries)=>{
    entries.forEach((e,idx)=>{
      if(e.isIntersecting){
        const el = e.target;
        const delay = (el.dataset.revealDelay ? Number(el.dataset.revealDelay) : (idx%6)*0.08);
        
        if(motionAvailable && motionEnabled()){
          window.motion.animate(
            el, 
            {opacity:[0,1], transform:["translateY(16px) scale(.995)", "translateY(0) scale(1)"]}, 
            {delay:delay, duration:0.8, easing:[0.2,0.9,0.2,1]}
          );
        } else {
          el.classList.add('revealed');
        }
        revealIO.unobserve(el);
      }
    });
  },{threshold:0.12});
  revealElems.forEach(el=>revealIO.observe(el));

  // Skill progress bars filling animation
  const skillBars = qsa('.skill-bar');
  const skillIO = new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        const el = entry.target; 
        const level = el.getAttribute('data-level') || '60';
        const bar = el.querySelector('span');
        
        if(bar){
          if(window.motion && motionEnabled()){
            window.motion.animate(bar, {width: [0, level + '%']}, {duration: 1.1, easing: 'ease-in-out'});
          } else {
            bar.style.width = level + '%';
          }
        }
        skillIO.unobserve(el);
      }
    });
  },{threshold:0.35});
  skillBars.forEach(sb=>skillIO.observe(sb));

  // Animated stats counter (Counts upward on scroll reveal)
  (function counters(){
    const stats = qsa('.stat strong');
    if(!stats.length || !motionEnabled()) return;
    
    const ctrIO = new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          const el = entry.target; 
          const to = Number(el.textContent.replace(/\D/g,'')) || 0;
          let start = 0; 
          const dur = 1200; 
          const startTime = performance.now();
          
          function step(now){
            const t = Math.min(1,(now-startTime)/dur);
            el.textContent = Math.round(t*to);
            if(t<1) requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
          ctrIO.unobserve(el);
        }
      });
    },{threshold:0.4});
    stats.forEach(s=>ctrIO.observe(s));
  })();

  /*
   * ==========================================================================
   * BUTTON EFFECTS: MAGNETIC FOLLOW & RIPPLING
   * ==========================================================================
   */
  (function interactiveButtons(){
    const buttons = qsa('.btn');
    buttons.forEach(btn=>{
      btn.classList.add('magnetic');
      
      // Dynamic client-side ripple circle creation
      btn.addEventListener('click', function(e){
        const rect = this.getBoundingClientRect();
        const ripple = document.createElement('span');
        ripple.className = 'ripple';
        
        const size = Math.max(rect.width, rect.height) * 1.4;
        ripple.style.width = ripple.style.height = size + 'px';
        ripple.style.left = (e.clientX - rect.left - size/2) + 'px';
        ripple.style.top = (e.clientY - rect.top - size/2) + 'px';
        this.appendChild(ripple);
        
        if(window.motion && motionEnabled()){
          window.motion.animate(
            ripple, 
            {transform: ['scale(0)','scale(1)'], opacity:[0.6,0]}, 
            {duration:600, easing:[0.2,0.9,0.2,1]}
          ).finished.then(()=>ripple.remove());
        } else {
          ripple.style.transition = 'transform .6s, opacity .6s'; 
          ripple.style.transform='scale(1)'; 
          ripple.style.opacity='0'; 
          setTimeout(()=>ripple.remove(),700);
        }
      });
      
      // Physics calculation for magnetic hover pull
      let pointerOver = false;
      btn.addEventListener('pointerenter', ()=> pointerOver = true);
      btn.addEventListener('pointerleave', ()=> { pointerOver=false; btn.style.transform=''; });
      
      btn.addEventListener('pointermove', function(e){
        if(prefersReduced || !pointerOver) return;
        
        const rect = this.getBoundingClientRect();
        const x = (e.clientX - rect.left) - rect.width/2;
        const y = (e.clientY - rect.top) - rect.height/2;
        
        // Attenuate movement strength (pull only 12% toward pointer)
        const tx = x * 0.12; 
        const ty = y * 0.12;
        this.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.02)`;
      });
    });
  })();

  /*
   * ==========================================================================
   * HEADER SCROLL DECORATION & SCROLL BACK TRIGGER
   * ==========================================================================
   */
  (function headerAndTop(){
    const header = qs('.site-header'); 
    const scrollTopBtn = qs('#scroll-top');
    
    const onScroll = ()=>{
      if(window.scrollY>40){ 
        header.classList.add('scrolled'); 
        scrollTopBtn && scrollTopBtn.classList.add('show'); 
      } else { 
        header.classList.remove('scrolled'); 
        scrollTopBtn && scrollTopBtn.classList.remove('show'); 
      }
    };
    
    window.addEventListener('scroll', ()=>{ window.requestAnimationFrame(onScroll); });
    scrollTopBtn && scrollTopBtn.addEventListener('click', ()=> window.scrollTo({top:0,behavior:'smooth'}));
    onScroll();
  })();

  /*
   * ==========================================================================
   * PROJECT CARD INTERACTIONS & KEYBOARD DIALOG MODALS
   * ==========================================================================
   */
  (function projectInteractions(){
    const cards = qsa('.project-card');
    const modal = qs('#proj-modal');
    const modalPanel = qs('.modal-panel');
    const modalTitle = qs('.modal-title');
    const modalDesc = qs('.modal-desc');
    const modalTags = qs('.modal-tags');
    const modalLinks = qs('.modal-links');

    let lastFocused = null;
    
    // Open detail dialog with accessibility focus management
    function openModal(data){
      if(!modal) return;
      lastFocused = document.activeElement;
      modal.setAttribute('aria-hidden','false');
      document.body.style.overflow = 'hidden';
      
      // Bind database attributes to HTML dialog
      modalTitle.textContent = data.title || 'Project';
      modalDesc.textContent = data.desc || 'Project details.';
      modalTags.innerHTML = (data.tags||[]).map(t=>`<span class="tech">${t}</span>`).join('');
      modalLinks.innerHTML = (data.links||[]).map(l=>`<a class="btn btn-sm" href="${l.href}" target="_blank" rel="noopener">${l.label}</a>`).join(' ');
      
      // Auto focus primary element inside modal (for screen readers)
      const focusable = modal.querySelectorAll('a[href], button:not([disabled]), textarea, input, [tabindex]:not([tabindex="-1"])');
      const first = focusable[0];
      if(first) first.focus(); else modalPanel && modalPanel.focus();
      
      if(window.motion && !prefersReduced){
        window.motion.animate(modalPanel, {scale:[0.98,1], opacity:[0,1]}, {duration:350});
      }
      
      // Setup focus trap handler
      document.addEventListener('focus', trapFocus, true);
    }
    
    function closeModal(){ 
      if(!modal) return; 
      modal.setAttribute('aria-hidden','true'); 
      document.body.style.overflow = ''; 
      
      // Return user focus to card trigger
      if(lastFocused) lastFocused.focus(); 
      document.removeEventListener('focus', trapFocus, true); 
    }
    
    // Focus Trap helper: Prevents tab traversal from escaping the modal boundary
    function trapFocus(e){
      if(!modal || modal.getAttribute('aria-hidden')==='true') return;
      if(!modal.contains(e.target)){
        e.stopPropagation();
        const focusable = modal.querySelectorAll('a[href], button:not([disabled]), textarea, input, [tabindex]:not([tabindex="-1"])');
        if(focusable.length) focusable[0].focus();
      }
    }

    // Static project details mock database
    const projects = {
      'project-one': {title:'Project One', desc:'A modern real-time app. Built with React and Node. Focus on performance and UX.', tags:['React','Node','Socket'], links:[{label:'Live', href:'#'},{label:'Git', href:'#'}]},
      'project-two': {title:'Project Two', desc:'Design system and component library. Scalable, accessible components.', tags:['Design','Figma','Components'], links:[{label:'Demo', href:'#'}]},
      'project-three': {title:'Project Three', desc:'Backend and integrations powering analytics.', tags:['Node','Postgres','Docker'], links:[{label:'Docs', href:'#'}]}
    };

    // Attach card physics and events
    cards.forEach(card=>{
      const media = card.querySelector('.project-media');
      
      // 3D Tilt calculation based on mouse cursor coordinates relative to card center
      card.addEventListener('pointermove', (e)=>{
        if(prefersReduced) return;
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5; // Bounds output between -0.5 and 0.5
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        
        const rx = py * -8; // Pitch rotation
        const ry = px * 10; // Yaw rotation
        card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) translateZ(6px)`;
        if(media) media.style.transform = `translate3d(${px*10}px, ${py*8}px, 20px) scale(1.03)`;
      });
      
      card.addEventListener('pointerleave', ()=>{ 
        card.style.transform=''; 
        if(media) media.style.transform=''; 
      });

      // Accessibility: Open modal details using keyboard (Enter/Space keys)
      card.addEventListener('keydown', (e)=>{ 
        if(e.key==='Enter' || e.key===' ') { 
          const id = card.getAttribute('data-project'); 
          projects[id] && openModal(projects[id]); 
        }
      });
    });

    // Details button bindings
    qsa('.project-details').forEach(btn=>{
      btn.addEventListener('click', (e)=>{ 
        const key = btn.getAttribute('data-open'); 
        openModal(projects[key] || {}); 
      });
    });

    // Modal dismiss hooks
    qsa('[data-close]').forEach(el=> el.addEventListener('click', closeModal));
    document.addEventListener('keydown', function(e){ if(e.key==='Escape') closeModal(); });
    modal && modal.addEventListener('click', function(e){ if(e.target === modal) closeModal(); });
  })();

  /*
   * ==========================================================================
   * CONTACT FORM VALIDATION & AJAX SUBMISSION
   * ==========================================================================
   */
  const form = qs('#contact-form');
  if (form) {
    const statusEl = qs('#form-status', form);

    const setStatus = (message, type) => {
      if (!statusEl) return;
      statusEl.textContent = message;
      statusEl.classList.toggle('success', type === 'success');
      statusEl.classList.toggle('error', type === 'error');
      statusEl.hidden = false;
    };

    const clearStatus = () => {
      if (!statusEl) return;
      statusEl.textContent = '';
      statusEl.hidden = true;
      statusEl.classList.remove('success', 'error');
    };

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      clearStatus();

      const nameInput = qs('#name', form);
      const emailInput = qs('#email', form);
      const messageInput = qs('#message', form);

      // Reset validation states
      [nameInput, emailInput, messageInput].forEach(el => { if (el) el.style.borderColor = ''; });

      const name = nameInput ? nameInput.value.trim() : '';
      const email = emailInput ? emailInput.value.trim() : '';
      const message = messageInput ? messageInput.value.trim() : '';

      let hasError = false;

      // Inputs validations rules
      if (!name) { if (nameInput) nameInput.style.borderColor = 'var(--brand-red)'; hasError = true; }
      if (!message) { if (messageInput) messageInput.style.borderColor = 'var(--brand-red)'; hasError = true; }

      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (!email || !emailOk) { if (emailInput) emailInput.style.borderColor = 'var(--brand-red)'; hasError = true; }

      if (hasError) {
        setStatus('Please correct the highlighted fields before sending.', 'error');
        return;
      }

      // Disable submission buttons during network fetch calls
      const submitBtn = qs('button[type="submit"]', form);
      const buttonLabel = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.setAttribute('disabled', 'true');
        submitBtn.textContent = 'Sending...';
      }

      try {
        const response = await fetch(form.action || '/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, message }),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.error || 'Unable to send message.');
        }

        setStatus('Message sent successfully. I will get back to you soon.', 'success');
        form.reset();
      } catch (err) {
        setStatus(err.message || 'Unable to send the message. Please try again later.', 'error');
      } finally {
        if (submitBtn) {
          submitBtn.removeAttribute('disabled');
          submitBtn.textContent = buttonLabel;
        }
      }
    });
  }

  /*
   * ==========================================================================
   * INITIALIZATION & ENTRANCE EFFECTS
   * ==========================================================================
   */
  window.addEventListener('load', function(){
    const hero = qs('.hero');
    if(window.motion && motionEnabled() && hero){
      window.motion.animate(hero, {opacity:[0,1], transform:["translateY(18px)","translateY(0)"]}, {duration:0.9, easing:[0.2,0.9,0.2,1]});
    } else {
      document.body.classList.add('loaded');
    }
  });

})();
