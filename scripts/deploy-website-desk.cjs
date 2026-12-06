const fs = require('node:fs');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const cli = '../operations/data/tools/node_modules/firebase-tools/lib/';
const auth = require(cli+'auth');
const hosting = require(cli+'hosting/api');
const {requireAuth} = require(cli+'requireAuth');
const {getAccessToken, Client} = require(cli+'apiv2');
const site = 'astrology-automation';
const channel = 'website-desk';
const pathUtil = require('node:path');
const backup = pathUtil.resolve(__dirname, '../../operations-backups/website-desk-20261206/hosting-versions.json');
async function main() {
  const account = auth.getGlobalDefaultAccount();
  if (account?.user?.email !== 'bharatpatni.com@gmail.com') throw Error('Wrong Firebase account');
  await requireAuth({...account,project:site});
  const client = new Client({urlPrefix:'https://firebasehosting.googleapis.com',apiVersion:'v1beta1'});
  const path = '/sites/'+site;
  const live = () => client.get(path+'/releases',{queryParams:{pageSize:1}}).then(result=>result.body.releases[0].version);
  const current = await live();
  if (process.argv[2] === 'promote') {
    const verified = JSON.parse(fs.readFileSync(backup,'utf8'));
    if (current.name !== verified.previous) throw Error('The portal changed since preview; release stopped.');
    const preview = await hosting.getChannel(site,site,channel);
    if (preview.release?.version?.name?.split('/').pop() !== verified.preview.split('/').pop()) throw Error('Preview version changed: '+JSON.stringify(preview.release?.version?.name));
    await hosting.createRelease(site,site,'live',verified.preview,{message:'Add Website management module'});
    console.log(JSON.stringify(await live().then(v=>v.name)));
    return;
  }
  const files = {};
  let pageToken;
  do {
    const {body} = await client.get('/'+current.name+'/files',{queryParams:{pageSize:1000,...(pageToken?{pageToken}:{})}});
    for (const file of body.files || []) files[file.path] = file.hash;
    pageToken = body.nextPageToken;
  } while(pageToken);
  if (!files['/welcome.html'] || !files['/js/customer.js'] || Object.keys(files).length < 50 || !current.config) throw Error('Incomplete live manifest');
  const uploads = new Map();
  const liveDashboard = await fetch('https://app.bharatpatni.com/dashboard.html?website-preview='+current.name.split('/').pop()).then(response=>{if(!response.ok)throw Error('Could not read live dashboard'); return response.text();});
  const anchor = '<button class="nav-btn" onclick="openCustomerAccounts()">Customer Accounts</button>';
  if(!liveDashboard.includes(anchor))throw Error('Dashboard nav anchor not found');
  const dashboard = liveDashboard.includes('href="/website.html"') ? liveDashboard : liveDashboard.replace(anchor,anchor+'\n<a class="nav-btn" href="/website.html" style="display:block;text-decoration:none">Website management</a>');
  for (const file of ['/dashboard.html','/website.html','/website-desk.css','/website-desk.js']) {
    const data = zlib.gzipSync(file==='/dashboard.html'?Buffer.from(dashboard):fs.readFileSync('office-website'+file),{level:9});
    const hash = crypto.createHash('sha256').update(data).digest('hex');
    files[file] = hash;
    uploads.set(hash,data);
  }
  const version = (await client.post(path+'/versions',{config:current.config})).body.name;
  const {body:populated} = await client.post('/'+version+':populateFiles',{files});
  for (const hash of populated.uploadRequiredHashes || []) {
    if (!uploads.has(hash)) throw Error('Unexpected file hash to upload');
    const response = await fetch(populated.uploadUrl+'/'+hash,{method:'POST',headers:{Authorization:'Bearer '+await getAccessToken(),'Content-Type':'application/octet-stream'},body:uploads.get(hash)});
    if(!response.ok) throw Error('Hosting upload failed: '+response.status);
  }
  await client.patch('/'+version,{status:'FINALIZED'},{queryParams:{updateMask:'status'}});
  const preview = await hosting.getChannel(site,site,channel) || await hosting.createChannel(site,site,channel);
  await hosting.createRelease(site,site,channel,version,{message:'Website management preview'});
  fs.mkdirSync(pathUtil.dirname(backup),{recursive:true});
  fs.writeFileSync(backup, JSON.stringify({previous:current.name,preview:version,url:preview.url},null,2));
  console.log(JSON.stringify({version,url:preview.url,files:Object.keys(files).length,changed:['/dashboard.html','/website.html','/website-desk.css','/website-desk.js']}));
}
main().catch(error=>{console.error(error.message);process.exitCode=1});


