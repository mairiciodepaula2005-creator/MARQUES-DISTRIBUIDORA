(function(){
 function message(title,text){const screen=document.getElementById('accessScreen');screen.innerHTML='';const card=document.createElement('div');card.className='access-card';card.style.margin='auto';card.style.padding='28px';const heading=document.createElement('h1');heading.textContent=title;const paragraph=document.createElement('p');paragraph.textContent=text;card.append(heading,paragraph);screen.appendChild(card)}
 if(location.protocol==='file:'){message('Abra pelo endereço do site','A versão Firebase precisa de HTTPS ou de um servidor local. Use o endereço publicado no GitHub Pages; este arquivo no Drive contém o código para publicação.');return}
 const script=document.createElement('script');script.type='module';script.src='firebase-acesso.js?v=1';script.onerror=()=>message('Não foi possível conectar','Confira a internet e os arquivos publicados e atualize esta página.');document.head.appendChild(script);
})();
