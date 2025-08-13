"use client";
import React, { useEffect, useState } from "react";
import { Bar, Line } from "react-chartjs-2";
import jsPDF from "jspdf";
import "chart.js/auto";
import QRCode from "qrcode.react";

/** Domains **/
const domains = [
  "Physical Function",
  "Pain Interference",
  "Fatigue",
  "Anxiety",
  "Depression",
  "Ability to Participate in Social Roles",
];

const itemBanks = {
  "Physical Function": [
    "Are you able to walk a mile?",
    "Can you climb one flight of stairs?",
    "Can you carry groceries?",
    "Can you stand for one hour?",
    "Can you bend over and pick up something?",
    "Can you get in and out of a car?",
    "Can you lift 10 pounds?",
    "Can you dress yourself without help?"
  ],
  "Pain Interference": [
    "How much did pain interfere with your day-to-day activities?",
    "How much did pain interfere with your work around the home?",
    "How much did pain interfere with social activities?",
    "How much did pain interfere with your enjoyment of life?",
    "How much did pain make it hard to concentrate?",
    "How much did pain affect your sleep?",
    "How much did pain affect your mood?"
  ],
  "Fatigue": [
    "I feel tired.",
    "I have trouble starting things because I am tired.",
    "I feel exhausted.",
    "I feel fatigued when I wake up.",
    "I am too tired to enjoy things I like.",
    "I feel tired even after resting."
  ],
  "Anxiety": [
    "I felt nervous.",
    "I felt worried.",
    "I felt fearful.",
    "I had difficulty relaxing.",
    "I felt uneasy.",
    "I worried about many things."
  ],
  "Depression": [
    "I felt sad.",
    "I had trouble enjoying things I used to.",
    "I felt hopeless.",
    "I felt worthless.",
    "I felt like a failure.",
    "I had thoughts that I would be better off dead."
  ],
  "Ability to Participate in Social Roles": [
    "I am able to do my usual work.",
    "I am able to participate in social activities.",
    "I am satisfied with my social roles.",
    "I am able to do things for my family.",
    "I am able to spend time with friends.",
    "I am able to fulfill my responsibilities."
  ],
};

const responseOptions = ["Never", "Rarely", "Sometimes", "Often", "Always"];
const symptomDomains = new Set(["Fatigue","Pain Interference","Anxiety","Depression"]);
const functionDomains = new Set(["Physical Function","Ability to Participate in Social Roles"]);
const toCentered = (r)=> r-3;
const tFromResponses = (arr)=> Math.round(50 + 10 * (arr.map(toCentered).reduce((a,b)=>a+b,0)/arr.length));
const variance=(vals)=>{ const m=vals.reduce((a,b)=>a+b,0)/vals.length; return vals.reduce((a,b)=>a+Math.pow(b-m,2),0)/vals.length; };
function shuffle(a){ const b=[...a]; for(let i=b.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [b[i],b[j]]=[b[j],b[i]];} return b; }

function Button({children,className="",...props}){
  return (
    <button
      className={`px-6 py-5 rounded-full text-white text-lg font-semibold
                  bg-gradient-to-r from-indigo-600 via-fuchsia-500 to-cyan-400
                  hover:from-indigo-500 hover:via-fuchsia-400 hover:to-cyan-300
                  shadow-glow transition-all duration-150 hover:scale-[1.015] active:scale-[0.99] ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

function categoryFor(domain, t){
  if (symptomDomains.has(domain)){
    if (t < 45) return {label:"None–Mild", color:"bg-emerald-600"};
    if (t <= 55) return {label:"Average", color:"bg-sky-600"};
    if (t <= 65) return {label:"Moderate", color:"bg-amber-600"};
    return {label:"Severe", color:"bg-rose-600"};
  } else {
    if (t >= 60) return {label:"Above Average", color:"bg-emerald-600"};
    if (t >= 55) return {label:"Slightly Above", color:"bg-sky-600"};
    if (t >= 45) return {label:"Average", color:"bg-indigo-600"};
    if (t >= 35) return {label:"Mild Limitation", color:"bg-amber-600"};
    return {label:"Moderate–Severe Limitation", color:"bg-rose-600"};
  }
}
function interpret(domain,t){
  const base="PROMIS T-score (mean 50, SD 10).";
  const dir=symptomDomains.has(domain)?"Higher scores indicate MORE of the symptom/problem.":"Higher scores indicate BETTER function/ability.";
  let band=t<40?"Well below average (≤1 SD)":t<45?"Slightly below average":t<=55?"Average range":t<=60?"Slightly above average":"Well above average (≥1 SD)";
  let meaning;
  if (symptomDomains.has(domain)) meaning=t<45?"fewer/less severe symptoms than most people":t<=55?"symptom levels similar to most people":"more/more severe symptoms than most people";
  else meaning=t<45?"lower function/participation than most people":t<=55?"function/participation similar to most people":"better function/greater participation than most people";
  return `${band}. ${base} ${dir} For ${domain.toLowerCase()}, this suggests ${meaning}.`;
}
function loadTrends(){ try{ return JSON.parse(localStorage.getItem("promis_trends")||"{}"); }catch{ return {}; } }
function saveTrends(data){ localStorage.setItem("promis_trends", JSON.stringify(data)); }

export default function App(){
  const [domainIndex,setDomainIndex]=useState(0);
  const [items,setItems]=useState([]);
  const [i,setI]=useState(0);
  const [answers,setAnswers]=useState([]);
  const [finals,setFinals]=useState([]);
  const [summary,setSummary]=useState(false);
  const [autoRedirect, setAutoRedirect] = useState(false);
  const domain=domains[domainIndex];

  const minQ=4, maxQ=7, stopVar=0.20;

  useEffect(()=>{ setItems(shuffle(itemBanks[domain])); setI(0); setAnswers([]); },[domainIndex]);

  function next(val){
    const newAns=[...answers,val]; setAnswers(newAns);
    const centered=newAns.map(toCentered); const v=variance(centered);
    if(newAns.length>=minQ && (v<=stopVar || newAns.length===maxQ)){
      const t=tFromResponses(newAns);
      const se=Math.round((Math.max(1.8,6-newAns.length))*10)/10;
      const entry={domain,tScore:t,se,ts:Date.now()};
      setFinals(prev=>[...prev,entry]);
      if(domainIndex<domains.length-1) setDomainIndex(d=>d+1); else setSummary(true);
      return;
    }
    setI(x=>x+1);
  }

  // Auto-redirect countdown when enabled
  useEffect(()=>{
    if(summary && autoRedirect){
      const id=setTimeout(()=> { window.location.href="https://texasspineandscoliosis.com/"; }, 6000);
      return ()=> clearTimeout(id);
    }
  },[summary, autoRedirect]);

  // Save trends when summary shows
  useEffect(()=>{
    if(!summary || finals.length===0) return;
    const trends=loadTrends();
    const date=new Date().toISOString().slice(0,10);
    finals.forEach(f=>{
      trends[f.domain]=trends[f.domain]||[];
      trends[f.domain].push({ date, tScore:f.tScore });
    });
    saveTrends(trends);
  },[summary]);

  if(summary){
    const data={ labels: finals.map(f=>f.domain), datasets:[{ label:"T-scores", data: finals.map(f=>f.tScore) }] };
    const trends=loadTrends();
    const lineData = {
      labels: (trends[domains[0]]||[]).map(p=>p.date),
      datasets: domains.map((d)=> ({
        label: d,
        data: (trends[d]||[]).map(p=>p.tScore),
        borderWidth: 2,
        fill: false,
        tension: 0.15
      }))
    };
    return (
      <div className="min-h-screen bg-cover bg-center flex items-center justify-center p-8 text-white" style={{backgroundImage:"url('/clinic.jpg')",backgroundRepeat:"no-repeat"}}>
        <div className="bg-black/60 backdrop-blur-sm p-10 rounded-3xl shadow-2xl w-full max-w-7xl">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-5xl font-extrabold">Your PROMIS Results</h2>
              <div className="text-lg sm:text-xl italic">Texas Spine and Scoliosis, Austin TX</div>
            </div>
            <img src="/logo_new.png" alt="Clinic Logo" className="h-16 rounded-xl shadow-md" />
          </div>

          
          <div className="absolute top-6 right-6 bg-white/90 rounded-xl p-3 shadow-md" id="qr-box">
            <div className="text-xs text-gray-600 mb-1 text-center">Scan to take survey</div>
            <QRCode value={typeof window !== 'undefined' ? window.location.href : 'https://example.com/survey'} size={86} includeMargin={false} />
          </div>
    <div className="bg-white rounded-2xl p-6 text-black mb-8"><Bar data={data} /></div>

          {/* Summary Table */}
          <div className="overflow-x-auto mb-8">
            <table className="min-w-full text-left text-white">
              <thead className="uppercase tracking-wide text-indigo-200/90 text-sm">
                <tr><th className="py-3 pr-4">Domain</th><th className="py-3 pr-4">T-score</th><th className="py-3 pr-4">Category</th><th className="py-3">Brief explanation</th></tr>
              </thead>
              <tbody className="text-base">
                {finals.map((e,i)=>{
                  const cat=categoryFor(e.domain,e.tScore);
                  const alert = ( (symptomDomains.has(e.domain) && e.tScore>=65) || (functionDomains.has(e.domain) && e.tScore<35) );
                  return (
                    <tr key={i} className={`border-t border-white/10 ${alert? "bg-rose-900/30":""}`}>
                      <td className="py-4 pr-4 font-semibold">{e.domain}</td>
                      <td className={`py-4 pr-4 font-bold ${alert? "text-rose-300":"text-indigo-300"}`}>{e.tScore}</td>
                      <td className="py-4 pr-4"><span className={`inline-block px-3 py-1 rounded-full text-white text-sm ${cat.color}`}>{cat.label}</span></td>
                      <td className="py-4 opacity-90">{interpret(e.domain,e.tScore)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Trends */}
          <div className="bg-white rounded-2xl p-6 text-black mb-8">
            <h3 className="text-xl font-semibold mb-4">Trends over time (this device)</h3>
            <div className="text-sm text-gray-600 mb-4">As you complete future surveys, scores will chart here.</div>
            <Line data={lineData} />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-3 justify-center">
            <Button onClick={()=>{
              const doc=new jsPDF();
              doc.setFontSize(18); doc.text("Texas Spine and Scoliosis, Austin TX",20,20);
              doc.setFontSize(14); doc.text("PROMIS Assessment Results",20,30);
              finals.forEach((e,i)=>{
                const y=45+i*24; const cat=categoryFor(e.domain,e.tScore).label;
                doc.setFontSize(12); doc.text(`${e.domain}: T-score ${e.tScore} (${cat}) (SE ${e.se})`,20,y);
                doc.setFontSize(10); doc.text(doc.splitTextToSize(interpret(e.domain,e.tScore),170),20,y+8);
              });
              doc.save("PROMIS_results.pdf");
            }}>Export PDF</Button>

            <Button className="bg-emerald-600" onClick={()=>{
              const subject=encodeURIComponent("PROMIS Results - Texas Spine and Scoliosis");
              const lines=finals.map(e=>{ const cat=categoryFor(e.domain,e.tScore).label; return `${e.domain}: T-score ${e.tScore} (${cat}) — ${interpret(e.domain,e.tScore)}`; });
              const body=encodeURIComponent(lines.join("\n"));
              window.location.href=`mailto:?subject=${subject}&body=${body}`;
            }}>Email Results</Button>

            <Button className="bg-blue-600" onClick={()=> window.print()}>Print</Button>

            <Button className="bg-indigo-500" onClick={()=> window.location.href="https://texasspineandscoliosis.com/"}>Submit & Finish</Button>

            <Button className={`bg-slate-700 ${autoRedirect?"opacity-80":""}`} onClick={()=> setAutoRedirect(v=>!v)}>
              {autoRedirect ? "Auto-redirect in 6s (ON)" : "Auto-redirect in 6s (OFF)"}
            </Button>
          </div>

          <p className="text-center text-lg mt-8">Thank you for taking the survey.</p>
        </div>
      </div>
    );
  }

  // QUESTION SCREEN with progress ring (right side)
  const totalSteps = maxQ;
  const currentSteps = Math.min(answers.length, totalSteps);
  const pct = currentSteps/totalSteps;
  const ringSize=96, stroke=10, radius=(ringSize-stroke)/2, circumference=2*Math.PI*radius, offset=circumference*(1-pct);

  return (
    <div className="min-h-screen p-6 sm:p-8 bg-cover bg-center flex flex-col justify-center items-center text-white" style={{backgroundImage:"url('/clinic.jpg')",backgroundRepeat:"no-repeat"}}>
      <div className="bg-black/45 backdrop-blur-sm p-8 sm:p-10 rounded-3xl shadow-2xl w-full max-w-4xl">
        {/* Header with ring on the right */}
        <div className="mb-6 flex items-center justify-between gap-4">
          <div className="text-left">
            <h1 className="text-4xl sm:text-5xl font-extrabold drop-shadow">Health Survey</h1>
            <div className="text-sm sm:text-base italic opacity-90 mt-1">Texas Spine and Scoliosis, Austin TX</div>
            <div className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-indigo-200">
              <span className="text-base">Domain:</span>
              <span className="text-lg font-semibold">{domains[domainIndex]}</span>
            </div>
          </div>
          <svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`}>
            <circle cx={ringSize/2} cy={ringSize/2} r={radius} stroke="rgba(255,255,255,0.25)" strokeWidth={stroke} fill="none" />
            <circle cx={ringSize/2} cy={ringSize/2} r={radius} stroke="#22d3ee" strokeWidth={stroke} fill="none"
              strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
              transform={`rotate(-90 ${ringSize/2} ${ringSize/2})`} />
            <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle" fontSize="16" fill="white">{Math.round(pct*100)}%</text>
          </svg>
        </div>

        {/* Question Card */}
        <div className="bg-white text-gray-900 rounded-3xl p-8 sm:p-10 text-center shadow-xl">
          <div className="text-2xl sm:text-3xl font-semibold leading-snug mb-8">{items[i]}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {responseOptions.map((label, idx)=> (
              <Button key={label} onClick={()=> next(idx+1)} className="py-6 w-full text-xl">{label}</Button>
            ))}
          </div>
        </div>
      </div>
    
      <div className="mt-8 flex justify-center">
        <button
          onClick={() => window.open(typeof window !== 'undefined' ? window.location.href : 'https://example.com/survey', '_blank')}
          className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-6 py-3 rounded-full shadow-md"
        >
          Open Survey
        </button>
      </div>
</div>
  );
}
