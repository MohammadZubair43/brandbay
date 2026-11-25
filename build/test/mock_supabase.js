/* Test stand-in for supabase-js: in-memory tables, auth, storage, and the key database triggers. */
(function(){
  const db={profiles:[],campaigns:[],drafts:[],messages:[],invoices:[],reviews:[],brand_kits:[],social_accounts:[],posts:[],bookings:[],notifications:[],activity:[],brand_files:[],packages:[],shoot_calls:[],shoot_applications:[]};
  const seq={campaigns:1000,invoices:200,bookings:300,drafts:0,messages:0,reviews:0,posts:0,notifications:0,activity:0,brand_files:0,packages:0,shoot_calls:500,shoot_applications:0};
  const users=[];let session=null;window.__mockSetSession=s=>{session=s};const listeners=[];const calls=[];
  const now=()=>new Date().toISOString();
  const uuid=()=>"u-"+Math.random().toString(36).slice(2,10);
  const notify=(to,body,link)=>{if(!to)return;db.notifications.push({id:++seq.notifications,user_id:to,body,link,read:false,created_at:now()})};
  const staff=()=>db.profiles.filter(p=>p.role==="employee"&&p.status==="Active").map(p=>p.id);
  const pname=id=>{const p=db.profiles.find(x=>x.id===id);return p?(p.company||p.name):"?"};
  function afterInsert(t,r){
    if(t==="campaigns"){r.ref="BB-"+r.id;r.stage=r.stage||"Submitted";r.research=r.research||{audience:"",competitors:"",hashtags:""};
      const inv={id:++seq.invoices,campaign_id:r.id,business_id:r.business_id,amount:r.budget,status:"Due",due:new Date(Date.now()+7*864e5).toISOString().slice(0,10),created_at:now()};inv.ref="INV-"+inv.id;db.invoices.push(inv);
      staff().forEach(s=>notify(s,"New request from "+pname(r.business_id)+": "+r.title,"c-"+r.ref))}
    if(t==="invoices")r.ref="INV-"+r.id;
    if(t==="bookings"){r.ref="BK-"+r.id;r.status="Requested";notify(r.influencer_id,"New shoot from "+pname(r.business_id)+" ("+r.deliverable+"): please come on "+r.shoot_date+" at "+r.shoot_time+". 📍 "+r.location+". Fee ₹"+r.fee+".","bookings")}
    if(t==="drafts"){r.status="Pending";const c=db.campaigns.find(c=>c.id===r.campaign_id);if(c&&["Submitted","Research"].includes(c.stage))c.stage="Content";notify(c.business_id,pname(r.manager_id)+" sent a new "+r.type+" for approval","approvals")}
    if(t==="posts")r.status=r.status||"Scheduled";
    if(t==="shoot_calls"){r.ref="SC-"+r.id;r.status="Open";r.category=r.category||"Any";r.city=r.city||"Any";r.spots=r.spots||1;
      db.profiles.filter(p=>p.role==="influencer"&&p.status==="Active"&&(r.category==="Any"||p.category===r.category)&&(r.city==="Any"||p.city===r.city)).forEach(p=>notify(p.id,"New shoot call from "+pname(r.business_id)+": "+r.title,"calls"))}
    if(t==="shoot_applications"){r.status="Applied";r.booking_id=null;const c=db.shoot_calls.find(c=>c.id===r.call_id);notify(c.business_id,pname(r.influencer_id)+" applied to your shoot call: "+c.title,"calls")}
  }
  class Q{
    constructor(t){this.t=t==="directory"?"profiles":t;this.view=t;this.f=[];this.op="select";this.ord=null;this.lim=null;this.one=false;this.ret=false}
    select(){if(this.op!=="select")this.ret=true;return this}
    eq(c,v){this.f.push([c,v]);return this}
    order(c,o){this.ord=[c,!o||o.ascending!==false];return this}
    limit(n){this.lim=n;return this}
    single(){this.one=true;return this}
    insert(rows){this.op="insert";this.rows=[].concat(rows);return this}
    update(o){this.op="update";this.patch=o;return this}
    upsert(o){this.op="upsert";this.rows=[].concat(o);return this}
    delete(){this.op="delete";return this}
    match(r){return this.f.every(([c,v])=>String(r[c])===String(v))}
    exec(){
      const T=db[this.t];if(!T)return{data:null,error:{message:"relation "+this.t+" does not exist"}};
      calls.push([this.op,this.t,this.patch||this.rows||null]);
      let out;
      if(this.op==="insert"){out=this.rows.map(r=>{const row=Object.assign({created_at:now()},r);if(this.t!=="profiles")row.id=++seq[this.t];T.push(row);afterInsert(this.t,row);return row})}
      else if(this.op==="upsert"){out=this.rows.map(r=>{const key=this.t==="brand_kits"?["business_id"]:this.t==="social_accounts"?["business_id","platform"]:["id"];
        const ex=T.find(x=>key.every(k=>x[k]===r[k]));if(ex){Object.assign(ex,r);return ex}const row=Object.assign({},r);T.push(row);return row})}
      else if(this.op==="update"){out=T.filter(r=>this.match(r));
        if(this.t==="profiles"&&this.patch.role)return{data:null,error:{message:"Only the BrandBay team can change role, status or email"}};
        out.forEach(r=>{const old=Object.assign({},r);Object.assign(r,this.patch);
          if(this.t==="bookings"&&old.status!==r.status){const who=pname(r.influencer_id);if(r.status==="Accepted")notify(r.business_id,who+" accepted the shoot","influencers");if(r.status==="Uploaded")notify(r.business_id,who+" uploaded the "+r.deliverable+". Please review it.","influencers");if(r.status==="Approved")notify(r.influencer_id,pname(r.business_id)+" approved your "+r.deliverable,"earnings")}
          if(this.t==="campaigns"&&old.manager_id!==r.manager_id&&r.manager_id){notify(r.manager_id,"You're now managing "+r.title,"c-"+r.ref)}
          if(this.t==="profiles"&&old.status!=="Active"&&r.status==="Active")notify(r.id,"Your BrandBay account is verified. You're all set!","overview");
          if(this.t==="shoot_calls"&&old.status!==r.status&&r.status!=="Open")db.shoot_applications.filter(a=>a.call_id===r.id&&a.status==="Applied").forEach(a=>{a.status="Not picked";notify(a.influencer_id,"The shoot call \""+r.title+"\" is closed","calls")});
          if(this.t==="drafts"&&r.status==="Approved"&&old.status!=="Approved")notify(r.manager_id,"Draft approved","approvals")})}
      else if(this.op==="delete"){out=T.filter(r=>this.match(r));out.forEach(r=>T.splice(T.indexOf(r),1))}
      else{out=T.filter(r=>this.match(r));if(this.view==="directory")out=out.filter(p=>p.status==="Active"||(session&&p.id===session.user.id)).map(p=>{const c=Object.assign({},p);delete c.email;delete c.phone;return c})}
      out=out.map(r=>Object.assign({},r));
      if(this.ord){const [c,asc]=this.ord;out.sort((a,b)=>(a[c]>b[c]?1:-1)*(asc?1:-1))}
      if(this.lim)out=out.slice(0,this.lim);
      if(this.one){if(!out.length)return{data:null,error:{message:"JSON object requested, multiple (or no) rows returned"}};return{data:out[0],error:null}}
      return{data:(this.op==="select"||this.ret)?out:null,error:null};
    }
    then(res,rej){return new Promise(r=>setTimeout(()=>r(this.exec()),5)).then(res,rej)}
  }
  function emit(ev){listeners.forEach(f=>f(ev,session))}
  const client={
    from:t=>new Q(t),
    rpc:(n,a)=>{calls.push(["rpc",n,a]);
      if(n==="pick_applicant"){const ap=db.shoot_applications.find(x=>x.id===a.app_id),c=db.shoot_calls.find(x=>x.id===ap.call_id);
        if(c.status!=="Open"||ap.status!=="Applied")return Promise.resolve({data:null,error:{message:"This creator is no longer available for this call"}});
        const b={id:++seq.bookings,created_at:now(),influencer_id:ap.influencer_id,business_id:c.business_id,booked_by:session.user.id,shoot_date:c.shoot_date,shoot_time:c.shoot_time,location:c.location,deliverable:c.deliverable,fee:c.fee,brief:c.title+(c.brief?"\n"+c.brief:"")};
        db.bookings.push(b);afterInsert("bookings",b);ap.status="Picked";ap.booking_id=b.id;
        if(db.shoot_applications.filter(x=>x.call_id===c.id&&x.status==="Picked").length>=c.spots){c.status="Closed";db.shoot_applications.filter(x=>x.call_id===c.id&&x.status==="Applied").forEach(x=>{x.status="Not picked";notify(x.influencer_id,"The shoot call \""+c.title+"\" is closed","calls")})}
        return Promise.resolve({data:b.id,error:null})}if(n==="remind_booking"){const b=db.bookings.find(x=>x.id===a.bid);notify(b.influencer_id,"Reminder: "+b.deliverable+" shoot","bookings")}return Promise.resolve({data:null,error:null})},
    storage:{from:(bk)=>({remove:(ps)=>{calls.push(["remove",bk,ps]);return Promise.resolve({data:null,error:null})},upload:(p,f)=>{calls.push(["upload",bk+"/"+p,f&&f.name]);return Promise.resolve({data:{path:p},error:null})},createSignedUrl:p=>Promise.resolve({data:{signedUrl:"https://example.invalid/"+p},error:null})})},
    channel:()=>{const ch={on:()=>ch,subscribe:()=>ch};return ch},
    removeChannel:()=>{},
    auth:{
      getSession:()=>Promise.resolve({data:{session},error:null}),
      onAuthStateChange:f=>{listeners.push(f);return{data:{subscription:{unsubscribe(){}}}}},
      signUp:({email,password,options})=>{if(users.find(u=>u.email===email))return Promise.resolve({data:{},error:{message:"User already registered"}});
        const id=uuid(),m=(options&&options.data)||{};users.push({id,email,password});let r=m.role;if(!["business","pro","influencer"].includes(r))r="business";
        db.profiles.push({id,role:r,status:r==="business"?"Active":"Unverified",name:m.name,email,phone:m.phone,company:m.company,industry:m.industry,address:m.address,handle:m.handle,followers:m.followers,rate:m.rate?+m.rate:null,bio:m.bio,niche:m.niche,category:m.category,city:m.city,dept:null,created_at:now()});
        notify(id,"Welcome to BrandBay, "+m.name.split(" ")[0]+"!","overview");
        session={user:{id,email}};emit("SIGNED_IN");return Promise.resolve({data:{user:{id,email},session},error:null})},
      signInWithPassword:({email,password})=>{const u=users.find(x=>x.email===email&&x.password===password);if(!u)return Promise.resolve({data:{},error:{message:"Invalid login credentials"}});session={user:{id:u.id,email}};emit("SIGNED_IN");return Promise.resolve({data:{user:session.user,session},error:null})},
      resetPasswordForEmail:(email,o)=>{calls.push(["reset",email,o&&o.redirectTo]);return Promise.resolve({data:{},error:null})},
      updateUser:({password})=>{const u=users.find(x=>session&&x.id===session.user.id);if(!u)return Promise.resolve({data:{},error:{message:"Auth session missing"}});u.password=password;return Promise.resolve({data:{user:session.user},error:null})},
      signOut:()=>{session=null;emit("SIGNED_OUT");return Promise.resolve({error:null})}
    }
  };
  window.supabase={createClient:()=>client};
  window.__mock={db,users,calls,activate:(email)=>{db.profiles.find(x=>x.email===email).status="Active"},promote:(email)=>{const p=db.profiles.find(x=>x.email===email);p.role="employee";p.status="Active";p.dept="Operations"}};
})();
