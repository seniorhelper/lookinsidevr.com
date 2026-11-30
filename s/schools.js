document.getElementById('school-form').addEventListener('submit',function(e){e.preventDefault();var f=new FormData(this),lines=[];f.forEach(function(v,k){lines.push(k+': '+v)});
var to=['info','eyetoad.com'].join('@');location.href='mailto:'+to+'?subject='+encodeURIComponent('LookInsideVR classroom inquiry')+'&body='+encodeURIComponent(lines.join('\n'));
document.getElementById('form-note').textContent='Thanks! If your email app did not open, call 1-800-481-8638.';});
