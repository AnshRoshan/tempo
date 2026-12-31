import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, doc, collection, getDoc, getDocs, query, where, setDoc, serverTimestamp, terminate } from 'firebase/firestore';

const contexts = [];
async function context(name, authenticated) {
 const app = initializeApp({apiKey:'demo-not-a-real-key',projectId:'demo-tempo',authDomain:'localhost'}, name);
 const auth = getAuth(app);
 connectAuthEmulator(auth,'http://127.0.0.1:38999',{disableWarnings:true});
 const db=getFirestore(app);
 connectFirestoreEmulator(db,'127.0.0.1',38080);
 contexts.push({app,db});
 let uid;
 if(authenticated) {
   const token=JSON.stringify({sub:name,email:name+'@example.invalid',email_verified:true,name});
   const result=await signInWithCredential(auth,GoogleAuthProvider.credential(token));
   uid=result.user.uid;
 }
 return {db,uid};
}
const deny=async (fn)=>assert.rejects(fn, e=>e.code==='permission-denied');
try {
 const a=await context('alice',true), b=await context('bob',true), guest=await context('guest',false);
 assert.notEqual(a.uid,b.uid);
 const account=(c,uid=c.uid)=>doc(c.db,'users',uid);
 const profile=(c,uid=c.uid)=>doc(c.db,'users',uid,'profiles','shared-id');
 const day=(c,uid=c.uid)=>doc(c.db,'users',uid,'profiles','shared-id','planner','2027-01-01');
 const profileData=uid=>({ownerId:uid,name:'Example plan',start:'2027-01-01',age:'',weight:'',height:'',goal:'strength',level:'starting',routine:'strength',safety:'unscreened',pair:'1,5',third:false,workStart:'12:00',workEnd:'21:00',mob:'15:00',train:'18:00',walking:10,study:false,gate:false,habits:[],createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
 for(const c of [a,b]) {
   await setDoc(account(c),{uid:c.uid,theme:'light',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
   await setDoc(profile(c),profileData(c.uid));
   await setDoc(day(c),{ownerId:c.uid,dateKey:'2027-01-01',intention:c.uid===a.uid?'Alice private':'Bob private',focusMinutes:20,pomodorosDone:1,blocksJson:'[]',tasksJson:'[]',updatedAt:serverTimestamp()});
   assert.equal((await getDoc(day(c))).data().ownerId,c.uid);
   const profiles=await getDocs(query(collection(c.db,'users',c.uid,'profiles'),where('ownerId','==',c.uid)));
   assert.equal(profiles.size,1);
 }
 await deny(()=>getDoc(account(guest,a.uid)));
 await deny(()=>getDoc(day(guest,a.uid)));
 await deny(()=>getDoc(account(b,a.uid)));
 await deny(()=>getDoc(profile(b,a.uid)));
 await deny(()=>getDoc(day(b,a.uid)));
 await deny(()=>setDoc(day(b,a.uid),{ownerId:b.uid,dateKey:'2027-01-01',intention:'bad',focusMinutes:0,pomodorosDone:0,blocksJson:'[]',tasksJson:'[]',updatedAt:serverTimestamp()}));
 await deny(()=>setDoc(doc(a.db,'users',a.uid,'profiles','forged'),profileData(b.uid)));
 assert.equal((await getDoc(day(a))).data().intention,'Alice private');
 assert.equal((await getDoc(day(b))).data().intention,'Bob private');
 console.log('PASS: verified mock Google identities, owner writes/queries, guest/cross-account denial, forged owner denial, independent records');
} finally {
 for(const {app,db} of contexts){await terminate(db);await deleteApp(app);}
}
