/* Foreground loaders and session-local job cards. Server remains authoritative. */
(() => {
 const el=id=>document.getElementById(id), dialog=el('cv-work-loader'), entries=new Map(), history=new Map();
 let seq=0,timer=null,started=0,current=null,owner=null;
 const setText=(node,text)=>{if(node.textContent!==String(text))node.textContent=text;};
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const authorized=()=>typeof currentMembership==='function'&&!!currentMembership();
 const ownerKey=()=>authorized()?accessToken:null;
 const pct=x=>{const p=x.percent?.();return typeof p==='number'&&Number.isFinite(p)?Math.max(0,Math.min(100,p)):null;};
 const clickAction=x=>{const b=x?.button&&el(x.button);if(!b||b.disabled)return;if(b.type==='submit'&&b.form)b.form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));else b.click();};
 function makeCard(x){
   const card=node('article','cv-job-card'), top=node('div','cv-job-top'), info=node('div','cv-job-info'), type=node('p','cv-job-kind'), name=node('h2','cv-job-name'), details=node('p','cv-job-details'), tag=node('span','cv-job-tag');
   info.append(type,name,details);top.append(info,tag);const track=node('div','cv-job-track'),fill=node('span');track.append(fill);const line=node('div','cv-job-line'),status=node('span'),number=node('span');line.append(status,number);const time=node('p','cv-job-time'),actions=node('div','cv-job-actions');
   const reopen=node('button','account-button','Show loading'),cancel=node('button','account-button cv-job-cancel','Cancel'),workspace=node('button','account-button','Open workspace'),save=node('a','primary cv-job-save','Save file'),error=node('p','cv-job-error');
   for(const b of [reopen,cancel,workspace])b.type='button';save.href='#';error.setAttribute('role','status');
   reopen.onclick=()=>{if(!entries.has(x.id)||owner!==ownerKey())return;x.minimized=false;started=0;draw();};cancel.onclick=()=>{if(entries.has(x.id)&&owner===ownerKey())clickAction(x);draw();};workspace.onclick=()=>{if(authorized())goToWorkspace();};
   actions.append(reopen,cancel,workspace,save);card.append(top,track,line,time,actions,error);el('cv-jobs-list').prepend(card);return {card,type,name,details,tag,track,fill,status,number,time,reopen,cancel,workspace,save,error};
 }
 function updateCard(x){
   const u=x.ui, done=x.result?.status, data={...x.job,...x.result}, p=done==='done'?100:done?x.lastPercent:pct(x);
   if(!done)x.lastPercent=p;
   setText(u.type,x.title.replace(/…$/,''));setText(u.name,data.name||'Media job');setText(u.details,[data.source,data.details].filter(Boolean).join(' · '));
   setText(u.tag,done==='done'?'Completed':done==='cancelled'?'Cancelled':done?'Failed':el(x.button)?.disabled?'Cancelling':'In progress');u.tag.dataset.status=done||'running';
   u.track.hidden=!!done&&done!=='done';u.track.dataset.indeterminate=String(p===null);u.fill.style.width=(p===null?30:p)+'%';
   setText(u.number,p===null||done&&done!=='done'?'':Math.round(p)+'%');setText(u.status,done?data.message||done:x.status?.()||'Processing…');
   setText(u.time,'Started '+new Date(x.created).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+(done?' · Finished '+new Date(x.finished).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):''));
   u.reopen.hidden=!!done;u.cancel.hidden=!!done;u.cancel.disabled=!!el(x.button)?.disabled;u.workspace.hidden=!(done==='done'&&data.workspace);u.save.hidden=!(done==='done'&&data.fileId);
   if(data.fileId&&!u.bound){u.bound=true;enableSave(u.save,data.fileId,msg=>setText(u.error,msg),false);}
 }
 function refresh(){
   let active=0,done=0,other=0;
   for(const x of history.values()){updateCard(x);if(!x.result)active++;else if(x.result.status==='done')done++;else other++;}
   setText(el('cv-jobs-active'),active);setText(el('cv-jobs-done'),done);setText(el('cv-jobs-other'),other);setText(el('cv-jobs-count'),active+' active');el('cv-jobs-count').hidden=!active;el('vg-side-jobs').setAttribute('aria-label',active?'Jobs, '+active+' active':'Jobs');el('cv-jobs-empty').hidden=history.size>0;el('cv-jobs-clear').disabled=!(done+other);
 }
 function sync(){const next=ownerKey();if(owner!==next){for(const x of history.values()){entries.delete(x.id);x.ui.card.remove();}history.clear();owner=next;}draw();}
 function draw(){
   refresh();
   const ordered=[...entries.values()].filter(x=>!x.minimized);
   current=ordered.find(x=>x.button)||ordered[ordered.length-1]||null;
   if(!entries.size){clearInterval(timer);timer=null;}
   if(!current||el('cv-startup').open){if(dialog.open)dialog.close();return;}
   if(!dialog.open&&performance.now()-started<180)return;
   const button=current.button?el(current.button):null, percent=pct(current),known=percent!==null;
   setText(el('cv-work-task'),current.title);setText(el('cv-work-status'),current.status?.()||'Loading Cutavero data…');dialog.dataset.determinate=String(known);el('cv-work-fill').style.width=known?percent+'%':'35%';el('cv-work-percent').hidden=!known;if(known)setText(el('cv-work-percent'),Math.round(percent)+'%');
   const cancel=el('cv-work-cancel');cancel.hidden=!button;cancel.disabled=!!button?.disabled;setText(cancel,button?.disabled?'Cancelling…':'Cancel');el('cv-work-minimize').hidden=!(current.job&&authorized());
   if(!dialog.open){try{dialog.showModal();}catch(_){return;}}
 }
 function begin(options){const id=++seq,x={...options,id,created:Date.now(),minimized:false};entries.set(id,x);if(x.job&&authorized()){const key=ownerKey();if(owner!==key){for(const old of history.values()){entries.delete(old.id);old.ui.card.remove();}history.clear();owner=key;}x.ui=makeCard(x);history.set(id,x);}
   if(!timer){started=performance.now();timer=setInterval(draw,150);}else if(!dialog.open)started=performance.now();draw();let ended=false;
   const end=(result)=>{if(ended)return;ended=true;entries.delete(id);if(history.has(id)){x.result=result||{status:'error',message:'Processing interrupted.'};x.finished=Date.now();x.lastPercent=pct(x);for(const old of history.values()){if(history.size<=50)break;if(old.result&&old!==x){old.ui.card.remove();history.delete(old.id);}}}draw();};end.minimized=()=>x.minimized;return end;
 }
 el('cv-work-cancel').onclick=()=>{clickAction(current);draw();};
 el('cv-work-minimize').onclick=()=>{if(!current?.job||!authorized())return;current.minimized=true;dialog.close();goToJobs();draw();};
 dialog.addEventListener('cancel',e=>e.preventDefault());
 el('cv-jobs-clear').onclick=()=>{for(const x of history.values())if(x.result){x.ui.card.remove();history.delete(x.id);}refresh();};
 window.cvLoading={begin,sync,hasButton:id=>[...entries.values()].some(x=>x.button===id),accountTitle(path){if(path==='auth/login')return 'Signing in…';if(path==='auth/signup')return 'Creating your account…';if(path==='auth/logout')return 'Signing out…';if(path.includes('support'))return 'Loading support…';if(path.includes('notifications'))return 'Updating notifications…';if(path.includes('upgrades'))return 'Loading memberships…';if(path.includes('settings'))return 'Updating account settings…';if(path.includes('trial/claim'))return 'Claiming your AI gift…';return 'Loading Cutavero data…';}};
})();
