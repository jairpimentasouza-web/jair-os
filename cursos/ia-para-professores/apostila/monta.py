"""Junta a apostila das aulas 1 a 11 (apostila-v2.html) com a parte 2 (parte2.html)."""
s=open('apostila-v2.html').read(); p=open('parte2.html').read()
def t(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
t('Apostila, aulas 1 a 11','Apostila, aulas 1 a 11 e 13 a 20')
t('Apostila · aulas 1 a 11','Apostila · aulas 1 a 11 e 13 a 20')
t('O que está entre [colchetes] você troca pelo seu caso.</p>','O que está entre [colchetes] você troca pelo seu caso. A parte 1 vai da aula 1 à 11. A parte 2, da 13 à 20. Cada uma termina com exercícios e gabarito.</p>')
i=s.rindex('</html>'); s=s[:i]+p+s[i:]
open('apostila-v3.html','w').write(s)
