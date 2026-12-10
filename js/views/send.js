/* CW Trainer: view: send
   Free sending with optional grading text. */
V.send=()=>{setTimeout(()=>{let txt='';resetStats();const out=$('#fo');
  D.sink=c=>{if(c==='\b'){txt=txt.replace(/\S+\s*$/,'');}else txt+=c;out.innerHTML=pretty(txt)};
  $('#fc').onclick=()=>{txt='';out.innerHTML='';resetStats();$('#fr').innerHTML=''};
  $('#fg').onclick=()=>{const t=norm($('#ft').value),g=norm(txt);const acc=t?Math.max(0,1-lev([...t],[...g])/t.length):null;$('#fr').innerHTML=report(D.st,acc)};
  document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{$('#ft').value=b.dataset.t})});
  return `<h2>Free sending</h2><p class="mute">Sessions 9–10: send from a page or from your thoughts. Optionally paste the text you're sending to grade accuracy; spacing is graded either way.</p>
  ${historyCard()}<div class="card"><div class="live" id="fo" style="min-height:140px"></div><div class="row" style="margin-top:12px"><button class="pri" id="fg">Grade</button><button id="fc">Clear</button></div><div id="fr"></div></div>
  <div class="card"><label class="f">Grade against (optional)<textarea id="ft" rows="3" placeholder="e.g. CQ CQ CQ DE K5ABC K5ABC K"></textarea></label>
   <p class="mute" style="margin:10px 0 6px">Load a QSO template (Appendix G):</p><div class="row">
   <button data-t="CQ CQ CQ DE K5ABC K5ABC CQ CQ CQ DE K5ABC K5ABC K">Long CQ</button>
   <button data-t="W1AW DE K5ABC = TNX FER THE CALL = UR RST IS 579 579 = MY QTH IS ROUND ROCK, TX ROUND ROCK, TX = MY NAME IS JOE JOE = SO HW CPY? + W1AW DE K5ABC K">First exchange</button>
   <button data-t="TNX FER QSO = 73 ES HPE CUAGN + W1AW DE K5ABC *">Sign-off</button></div></div>`};

tab('send','Send',30);
