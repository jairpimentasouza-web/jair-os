"""Questões do exemplo (Matemática, 7º ano). O último item de cada linha é a conta que confere a resposta certa."""
from fractions import Fraction as F
Q=[
('Frações','Fácil','Quanto é 1/5 + 3/5?','4/5','4/10','3/25','3/5',F(1,5)+F(3,5)),
('Frações','Fácil','Quanto é 2/3 de 12?','8','4','6','18',F(2,3)*12),
('Frações','Fácil','Qual fração é igual a 1/2?','4/8','2/6','3/5','1/4',F(1,2)),
('Frações','Médio','Quanto é 1/2 + 1/3?','5/6','2/5','1/6','2/6',F(1,2)+F(1,3)),
('Frações','Médio','Quanto é 3/4 menos 1/2?','1/4','2/2','2/4','1/8',F(3,4)-F(1,2)),
('Frações','Médio','Uma garrafa tem 3/4 de litro de suco. Quantos copos de 1/8 de litro ela enche?','6','3','8','4',F(3,4)/F(1,8)),
('Frações','Difícil','Lia leu 1/4 de um livro na segunda e 1/3 na terça. Faltam 50 páginas. Quantas páginas o livro tem?','120','70','100','150',50/(1-F(1,4)-F(1,3))),
('Frações','Difícil','Um tanque estava com 2/5 da água. Depois de receber 30 litros, ficou com 1/2. Quantos litros cabem no tanque?','300','60','75','150',30/(F(1,2)-F(2,5))),
('Porcentagem','Fácil','Quanto é 10% de 80?','8','10','70','18',F(80,10)),
('Porcentagem','Fácil','Quanto é 50% de 36?','18','50','14','9',F(36,2)),
('Porcentagem','Fácil','Quanto é 25% de 40?','10','25','15','4',F(40,4)),
('Porcentagem','Médio','Uma camiseta de 60 reais está com 20% de desconto. Quanto ela custa agora?','48 reais','40 reais','12 reais','72 reais',60*F(8,10)),
('Porcentagem','Médio','Em uma turma de 30 alunos, 18 vão de ônibus. Quantos por cento vão de ônibus?','60%','18%','30%','40%',F(18,30)*100),
('Porcentagem','Médio','Um caderno custava 20 reais e passou a custar 23 reais. De quantos por cento foi o aumento?','15%','3%','23%','13%',F(3,20)*100),
('Porcentagem','Difícil','Um preço de 100 reais sobe 10% e depois cai 10%. Qual é o preço final?','99 reais','100 reais','101 reais','90 reais',100*F(11,10)*F(9,10)),
('Porcentagem','Difícil','Com 20% de desconto, um tênis saiu por 160 reais. Qual era o preço sem desconto?','200 reais','192 reais','180 reais','128 reais',160/F(8,10)),
('Área e perímetro','Fácil','Qual é a área de um retângulo de 6 cm por 4 cm?','24 cm²','20 cm²','10 cm²','12 cm²',6*4),
('Área e perímetro','Fácil','Qual é o perímetro de um quadrado de lado 5 cm?','20 cm','25 cm','10 cm','15 cm',4*5),
('Área e perímetro','Fácil','Qual é o perímetro de um retângulo de 7 cm por 3 cm?','20 cm','21 cm','10 cm','17 cm',2*(7+3)),
('Área e perímetro','Médio','Um quadrado tem perímetro de 36 cm. Qual é a área dele?','81 cm²','36 cm²','72 cm²','18 cm²',(36//4)**2),
('Área e perímetro','Médio','Qual é a área de um triângulo com base de 10 cm e altura de 6 cm?','30 cm²','60 cm²','16 cm²','32 cm²',10*6//2),
('Área e perímetro','Médio','Um terreno de 12 m por 8 m vai ser cercado, com um portão de 2 m. Quantos metros de cerca são necessários?','38 m','40 m','94 m','18 m',2*(12+8)-2),
('Área e perímetro','Difícil','Se os lados de um quadrado dobram, o que acontece com a área?','Fica 4 vezes maior','Fica 2 vezes maior','Fica igual','Fica 8 vezes maior',2**2),
('Área e perímetro','Difícil','Um retângulo tem 48 cm² de área e um lado de 6 cm. Qual é o perímetro dele?','28 cm','14 cm','48 cm','54 cm',2*(6+48//6)),
]
def confere():
    import re
    for a,n,e,c,*w,v in Q:
        num=lambda t:F(re.search(r'\d+(/\d+)?',t).group())
        assert num(c)==v,(e,c,v)
        assert len({num(x) if re.search(r'\d',x) else x for x in [c,*w]})==4,('alternativas iguais em valor',e)
    return len(Q)
if __name__=='__main__':print(confere(),'questões conferidas')
