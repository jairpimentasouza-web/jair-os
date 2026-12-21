// Rota /militar-kiwify da função jair-os-public (o projeto está no limite de funções do plano).
// Recebe os avisos de venda da Kiwify e repassa o corpo cru ao banco, que confere a assinatura
// HMAC e libera ou encerra o acesso (militar.kiwify_receber). Sem assinatura válida, nada é gravado.
// Trecho só para referência: a função inteira vive no Supabase.
// No roteador, logo depois de /e5-kiwify:
//   if(p.endsWith('/militar-kiwify'))return militarKiwify(req);
async function militarKiwify(req:Request){
 if(req.method!=='POST')return json({nota:'use POST'},405);
 const corpo=await req.text();if(corpo.length>300000)return json({nota:'corpo grande demais'},413);
 const assinatura=new URL(req.url).searchParams.get('signature')||'';
 if(!/^[0-9a-f]{40}$/.test(assinatura))return json({nota:'assinatura inválida'},401);
 const {data,error}=await admin.rpc('militar_kiwify_receber',{p_corpo:corpo,p_assinatura:assinatura});
 if(error){console.error('militar_kiwify',error.message);return json({nota:'falha ao gravar'},500)}
 return json({nota:data.nota},data.http);
}
