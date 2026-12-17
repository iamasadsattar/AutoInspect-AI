const fs=require('fs'),{chromium}=require('playwright')
const labels=require('./evaluation/labels.json')
const appshot=fs.readFileSync('qa-1440-garage.png').toString('base64')
const html=`<!doctype html><meta charset=utf-8><title>AutoInspect AI | Asad Sattar</title>
<style>@page{size:letter;margin:0}body{margin:0;font:10pt/1.14 'Times New Roman',serif;color:black}section{box-sizing:border-box;width:8.5in;height:11in;padding:.68in .68in .7in;break-after:page}section:last-child{break-after:auto}header{text-align:center;font-size:11pt;margin-bottom:18pt}h1{font-weight:400;font-size:23pt;line-height:1.08;margin:0 0 14pt}main{display:grid;grid-template-columns:1fr 1fr;gap:.24in}article{min-width:0;text-align:justify}p{margin:0 0 3pt;text-indent:10pt}h2{text-align:center;font-size:10pt;font-weight:400;font-variant:small-caps;letter-spacing:.25pt;margin:10pt 0 5pt}h3{font:italic 10pt 'Times New Roman';margin:6pt 0 3pt}article>:first-child{margin-top:0}table{width:100%;border-collapse:collapse;font-size:9pt;margin:6pt 0 9pt}th,td{border:0.5pt solid;padding:3pt;text-align:center}td:first-child,th:first-child{text-align:left}caption{font-variant:small-caps;margin-bottom:4pt}img{width:100%;display:block;margin:7pt 0 4pt}small{display:block;font-size:8.5pt;line-height:1.12}a{color:black}b{font-size:9.3pt}ol{font-size:8.4pt;list-style:none;padding:0;margin:0}li{margin:0 0 3pt 13pt;text-indent:-13pt}</style>
<section><header><h1>AutoInspect AI: Paint Thickness and Image Texture<br>Analysis for Used-Car Inspection</h1>Asad Sattar &nbsp; · &nbsp; SAP ID 70177634<br><i>Introduction to Artificial Intelligence, The University of Lahore</i><br>Lahore, Pakistan</header>
<main><article>
<b><i>Abstract—</i>Used-car buyers often compare prices without a consistent record of body condition or immediate expenses. AutoInspect AI combines paint measurements, photographic review and purchase costs. The system groups panel readings by thickness and highlights areas of high texture in a photograph. In a controlled experiment with 120 simulated panels, a separate review rule detected 10 of 15 injected changes. In a pilot involving three licensed photographs, at least one highlight overlapped the selected damage region in two images. A lower door dent was missed. These findings support targeted reinspection while leaving diagnosis to an independent inspector.</b>
<p><b><i>Index Terms—</i>Clustering, computer vision, decision support, image texture, vehicle inspection.</b></p>
<h2>I. Introduction</h2>
<p>Consider a buyer inspecting two used cars in Lahore. One seller offers a lower price, but the buyer expects immediate repairs. The other car lacks paint measurements. A comparison should show how much each vehicle would cost and which questions remain unanswered. Treating missing measurements as evidence of good condition would distort that comparison.</p>
<p>The project addresses three questions. Which measurements warrant repetition? Where should a buyer look more closely in a panel photograph? How much of the budget remains after repairs and transfer fees? The application retains the observations that led to each result so the buyer can revisit the decision later.</p>
<h2>II. Background and Requirements</h2>
<p>Classified advertisements provide asking prices, a gauge supplies local thickness readings, and a photo album retains visual evidence. AutoInspect ties these sources to a vehicle record. A fixed snapshot of Lahore listings provides context for selected trims. The application exposes source links and does not estimate a final sale price.</p>
<p>The working persona is a first-time buyer using a phone during an inspection and a laptop afterward. This is a design assumption. No participant interviews were available. The required workflow includes private history, editable reports, side-by-side comparison, a checklist and an explicit option to proceed without a gauge.</p>
</article><article>
<h2>III. Methods</h2>
<h3>A. Panel measurements</h3>
<p>Each measured panel requires three to ten positive readings in micrometres. The model uses at least four comparable panels. For panel <i>i</i>, let <i>m</i><sub>i</sub> denote the median reading and <i>r</i><sub>i</sub> the difference between the largest and smallest readings. Let <i>B</i> be the median of panel medians and <i>D</i> their median absolute deviation from <i>B</i>.</p>
<p>The model initializes two centres at the minimum and maximum panel medians and applies nearest-centre assignment and mean updates for up to twenty iterations [1]. Equal readings yield one group. A cluster identifies similar thicknesses without assigning a damage label.</p>
<p>A separate rule requests a repeat measurement when <i>r</i><sub>i</sub> exceeds 0.30<i>B</i>. Otherwise it flags a panel for investigation when</p>
<div style="text-align:center;margin:6pt 0">|<i>m</i><sub>i</sub> − <i>B</i>| &gt; max(0.25<i>B</i>, 3<i>D</i>). <span style="float:right">(1)</span></div>
<p>These experimental thresholds compare panels within one vehicle. A uniform repaint could shift every reading while keeping the differences small.</p>
<h3>B. Photographic review</h3>
<p>The browser resizes a selected photograph to a maximum dimension of 1200 pixels. The server converts the JPEG to a 192 × 192 grayscale image and divides it into an 8 × 8 grid. For each cell it averages the absolute difference between four times the central pixel value and the sum of its four orthogonal neighbors.</p>
<p>Two-centre clustering separates cells by their texture scores. The system highlights up to four high-scoring cells. It requests a clearer image if exposure, detail or separation is inadequate. A reflection or trim edge can create more contrast than a smooth dent. The local model therefore leaves the damage category unresolved.</p>
<h3>C. Cost comparison</h3>
<p>The total equals asking price plus repairs and fees. In the Civic example, PKR 4,250,000 plus PKR 65,000 and PKR 25,000 gives PKR 4,340,000. A budget of PKR 4,500,000 leaves PKR 160,000. This is an affordability calculation, independent of the visual findings.</p>
</article></main></section>
<section style="padding-top:.62in"><main><article style="line-height:1.10">
<h2>IV. System Implementation</h2>
<p>React renders the garage, navigation, account controls, photo overlay and report. Existing browser JavaScript handles data entry and comparison. Node.js validates the input and recomputes each saved report. The standalone build uses SQLite. The hosted configuration uses Express and PostgreSQL, with separate tables for buyers, inspections, sessions and usage limits.</p>
<p>Passwords use salted scrypt hashes. The service checks both the session owner and the report identifier before changing a record. The admin can view the overall inspection count. The evaluator sees only its own reports. Neither role can edit another buyer’s inspection.</p>
<img src="data:image/png;base64,${appshot}"><small>Fig. 1. Garage view from the local browser test. The sample records demonstrate search, filtering and the cost comparison workflow.</small>
<p>The application saves a confirmed observation and its notes without storing the uploaded image. An optional cloud image classifier can return a category and explanation. Local texture analysis remains available without the external provider. The evaluation below covers the local pipeline only.</p>
<h2>V. Experiments and Results</h2>
<h3>A. Controlled thickness changes</h3>
<p>Five baselines of 85, 105, 135, 160 and 200 µm were crossed with four change levels. Each simulated vehicle had six panels. One panel received an increase of 0%, 20%, 35% or 100%. The other five served as controls. The resulting 20 vehicles contained 15 altered panels and 105 unchanged panels.</p>
<table><caption>TABLE I<br>Review flags by injected change</caption><tr><th>Panel condition</th><th>Panels</th><th>Flagged</th><th>Unflagged</th></tr><tr><td>Unchanged</td><td>105</td><td>0</td><td>105</td></tr><tr><td>20% increase</td><td>5</td><td>0</td><td>5</td></tr><tr><td>35% increase</td><td>5</td><td>5</td><td>0</td></tr><tr><td>100% increase</td><td>5</td><td>5</td><td>0</td></tr></table>
<p>The rule achieved 100% precision (10/10) and 66.7% recall (10/15). Overall agreement was 95.8% (115/120). The high proportion of unchanged panels masks the five missed moderate changes. These figures measure the rule on simulated readings, not repaint detection in real vehicles.</p>
</article><article style="line-height:1.08">
<h3>B. Photographic localization pilot</h3>
<p>Three licensed photographs from Wikimedia Commons [2]–[4] illustrated different kinds of visible damage. Before inference, Codex annotated six reference cells for each target. A hit required at least one of the four highlighted cells to overlap the reference set. No technician independently verified the annotations.</p>
<table><caption>TABLE II<br>Overlap between highlights and reference cells</caption><tr><th>Target</th><th>Matches</th><th>Image result</th></tr><tr><td>Front bumper [2]</td><td>2 of 4</td><td>Hit</td></tr><tr><td>Fender [3]</td><td>4 of 4</td><td>Hit</td></tr><tr><td>Lower door [4]</td><td>0 of 4</td><td>Miss</td></tr></table>
<p>The model highlighted the selected area in two of three images. Highlights on the door clustered near the window and missed the dent. Six of twelve highlighted cells overlapped the marked regions. With no clean controls, this pilot cannot estimate the false-alarm rate or performance on unseen vehicles.</p>
<h3>C. Software verification</h3>
<p>All 54 local API and analysis checks passed. Tests covered six screen widths from 320 to 1440 pixels. A 390-pixel workflow tested registration, upload, review, search and editing. Reports survived SQLite restarts while sessions expired.</p>
<p>Local PostgreSQL tests verified both marking roles, rejected incorrect passwords and protected report ownership. Controlled image tests covered a corrupt upload, poor exposure in both directions, a flat frame and a synthetic line. Production uptime remains untested.</p>
<h2>VI. Discussion and Conclusion</h2>
<p>AutoInspect preserves the distinction between an observation and a diagnosis. The main failure cases were moderate thickness changes and smooth dents. Future evaluation should include independent reference labels, clean panels, several lighting conditions and held-out vehicles. Buyer interviews should test whether users understand uncertainty and missing evidence.</p>
<h2>Acknowledgment</h2>
<p>OpenAI Codex assisted with software implementation, preliminary image annotations, test execution, interpretation, writing and slide preparation. No interview results are claimed.</p>
<h2>References</h2>
<ol><li>[1] S. Lloyd, “Least squares quantization in PCM,” <i>IEEE Trans. Inf. Theory</i>, vol. 28, no. 2, pp. 129–137, Mar. 1982, doi: 10.1109/TIT.1982.1056489.</li>${labels.map((r,i)=>'<li>['+(i+2)+'] '+r.author+', “<a href="'+r.source+'">'+r.source.split('File:')[1].replaceAll('_',' ')+'</a>,” Wikimedia Commons, '+r.license+'. Accessed Dec. 17, 2026.</li>').join('')}</ol>
</article></main></section>`
;(async()=>{
 const b=await chromium.launch().catch(()=>chromium.launch({channel:'msedge'}))
 try{
 const p=await b.newPage({viewport:{width:816,height:1056}})
 await p.setContent(html)
 console.log(await p.evaluate(()=>Array.from(document.querySelectorAll('article'),a=>Math.round(a.closest('section').getBoundingClientRect().bottom-a.lastElementChild.getBoundingClientRect().bottom))))
 await p.pdf({path:'submission/AutoInspect_IEEE_70177634.pdf',preferCSSPageSize:true,printBackground:true})
 await p.screenshot({path:'qa-ieee.png',fullPage:true})
 }finally{await b.close()}
})()

