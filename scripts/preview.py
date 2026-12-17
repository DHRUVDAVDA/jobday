from pathlib import Path
base=Path(__file__).resolve().parents[1]
site=base/'site'
html=(site/'index.html').read_text()
css=(site/'style.css').read_text()
model=(site/'model.js').read_text().replace('export ','')
app=(site/'app.js').read_text().split('\n',1)[1]
app=app.replace("const res=await fetch('./jobs.json',{cache:'no-cache'});if(!res.ok)throw Error('Feed unavailable');\n  const feed=await res.json();","const feed=JSON.parse(document.getElementById('inline-feed').textContent);")
data=(site/'jobs.json').read_text().replace('<','\\u003c')
head='<style>'+css+'</style><script type="application/json" id="inline-feed">'+data+'</script><script type="module">'+model+'\n'+app+'</script>'
html=html.replace('<link rel="stylesheet" href="./style.css"><script type="module" src="./app.js"></script>',head).replace('href="./"','href="#"')
(base/'Preview.html').write_text(html)
