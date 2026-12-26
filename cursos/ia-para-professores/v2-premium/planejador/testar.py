"""Recalcula no LibreOffice e compara com contas feitas à parte. Uso: python testar.py PASTA"""
import sys,random,subprocess,os,json,openpyxl,gerar as g
p=sys.argv[1];random.seed(14);K=g.K;err=0;n=0;casos=[]
for t in range(24):
    f=f'{p}/t{t:02}.xlsx'
    if t==0:g.gera(None,f)
    wb=openpyxl.load_workbook(f'{p}/Planejador-BNCC-limpo.xlsx');q={'cod':{},'aula':{},'ano':[]}
    pre=random.choice(sorted({k[:6] for k in K}));q['pre']=pre;wb['Cobertura']['G2']=random.choice([pre,pre.lower(),' '+pre])
    dele=[k for k in K if k[:6]==pre]
    for r in range(2,6):
        cs=random.sample(dele,min(len(dele),random.randint(0,5)));v=[random.randint(0,30) for _ in range(3)];tot=sum(v)+random.choice([0,0,0,3]);ten=tot+random.choice([0,0,-2,4])
        for c,x in zip('CDEFGH',[', '.join(cs)]+v+[tot,ten]):wb['Ano'][f'{c}{r}']=x
        q['ano'].append((cs,v,tot,ten))
    for b in range(1,5):
        for r in range(2,18):
            k=random.choice(dele) if random.random()<.4 else random.choice(K);z=random.random()
            s,e=(k,g.H[k]['texto']) if z<.6 else (f'({k})',g.H[k]['texto']) if z<.7 else (k.lower()+' ',g.H[k]['texto']) if z<.75 else (None,'') if z<.85 else ('EF06GE99','Este código não existe na BNCC do Ensino Fundamental') if z<.92 else (k+', '+k,'Escreva um código só, como EF06GE01')
            a=random.choice([None,1,2,3]);wb[f'Bim {b}'][f'C{r}']=s;wb[f'Bim {b}'][f'E{r}']=a;q['cod'][b,r]=(s,e);q['aula'][b,r]=a or 0
    wb.save(f);casos.append((f,q))
os.makedirs(p+'/calc',exist_ok=True)
subprocess.run(['soffice','--headless','--convert-to','xlsx','--outdir',p+'/calc']+[f for f,_ in casos]+[p+'/Planejador-BNCC-exemplo.xlsx',p+'/Planejador-BNCC-limpo.xlsx'],check=True,capture_output=True,timeout=280)
def ok(a,b,onde):
    global err,n;n+=1
    if (a if a is not None else '')!=b:
        err+=1
        if err<12:print('ERRO',onde,repr(a)[:90],repr(b)[:90])
for f,q in casos:
    w=openpyxl.load_workbook(p+'/calc/'+os.path.basename(f),data_only=True)
    for (b,r),(s,e) in q['cod'].items():ok(w[f'Bim {b}'][f'F{r}'].value,e,(f,b,r,s))
    for b in range(1,5):
        t=sum(q['aula'][b,r] for r in range(2,18));h=q['ano'][b-1][3];ok(w[f'Bim {b}']['E18'].value,t,(f,b,'soma'))
        ok(w[f'Bim {b}']['F18'].value,'' if t==0 else 'Preencha as aulas na aba Ano' if h==0 else 'Fechou com a aba Ano' if t==h else f'Sobram {h-t}' if t<h else f'Passou {t-h}',(f,b,'fecha',t,h))
        cs,v,tot,ten=q['ano'][b-1];ok(w['Ano'][f'I{b+1}'].value,'A soma não bate' if sum(v)!=tot else 'Fechou' if tot==ten else f'Sobram {ten-tot}' if tot<ten else f'Passou {tot-ten}',(f,'ano',b))
    dele={k for k in K if k[:6]==q['pre']};vis=set()
    for r in range(2,g.MAXN+2):
        k=w['Cobertura'][f'A{r}'].value
        if not k:continue
        vis.add(k);na=sum(k in cs for cs,*_ in q['ano']);ns=sum(bool(s) and k in s.upper() for s,_ in q['cod'].values())
        ok(w['Cobertura'][f'B{r}'].value,na,(f,k,'ano'));ok(w['Cobertura'][f'C{r}'].value,ns,(f,k,'sem'));ok(w['Cobertura'][f'E{r}'].value,g.H[k]['texto'],(f,k,'txt'))
        ok(w['Cobertura'][f'D{r}'].value,'Falta no ano' if na==0 else 'Repetida no ano' if na>1 else 'Falta nas semanas' if ns==0 else 'Tudo certo',(f,k,'sit'))
    ok(vis,dele,(f,'conjunto'))
for a in('exemplo','limpo'):
    w=openpyxl.load_workbook(f'{p}/calc/Planejador-BNCC-{a}.xlsx',data_only=True);e=[(s.title,c.coordinate,c.value) for s in w for l in s.iter_rows() for c in l if isinstance(c.value,str) and c.value.startswith('#')];print(a,'erros de fórmula',e[:3]);ok(len(e),0,a)
    print([w['Ano'][f'I{r}'].value for r in range(2,6)],w['Bim 1']['E18'].value,w['Bim 1']['F18'].value,[w['Cobertura'][f'D{r}'].value for r in range(2,17)])
print('conferidos',n,'erros',err)
