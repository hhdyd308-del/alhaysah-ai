const form=document.querySelector("#chat"), input=document.querySelector("#message"), send=document.querySelector("#send"), box=document.querySelector("#conversation");
form.addEventListener("submit",async e=>{
 e.preventDefault(); const message=input.value.trim(); if(!message)return;
 const q=document.createElement("div");q.className="question";q.textContent=message;box.appendChild(q);
 input.value="";send.disabled=true;send.textContent="جاري الرد...";
 const r=document.createElement("div");r.className="reply";r.textContent="أفكر...";box.appendChild(r);box.scrollTop=box.scrollHeight;
 try{const res=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:document.querySelector("#model").value,message})});
 const data=await res.json();if(!res.ok)throw new Error(data.detail||"حدث خطأ");r.textContent=data.answer;
 }catch(err){r.textContent="تعذر الحصول على رد. تأكد أن السيرفر والنموذج يعملان. التفاصيل: "+err.message}
 finally{send.disabled=false;send.textContent="إرسال";box.scrollTop=box.scrollHeight}
});
