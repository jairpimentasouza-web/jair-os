# monta.sh a140 : monta no container
export TELA_VIDEOS=$LAB/videos TELA_MONTAGEM=$LAB/mont_$1 TELA_SAIDA=$LAB/saida FFMPEG=/usr/bin/ffmpeg TELA_CROP=crop=1920:748:0:0
mkdir -p $TELA_SAIDA; cd /home/user/jair-os/cursos/ia-aplicada-negocios/tela; python3 roteiro_$1.py > $LAB/$1.json
python3 -c "
import certifi,os,sys,runpy
certifi.where=lambda:'/root/.ccr/ca-bundle.crt'
import edge_tts; C=edge_tts.Communicate
class P(C):
    def __init__(s,*a,**k): k.setdefault('proxy',os.environ.get('HTTPS_PROXY')); super().__init__(*a,**k)
edge_tts.Communicate=P; sys.path.insert(0,'.'); sys.argv=['montar.py','$LAB/'+'$1.json']; runpy.run_path('montar.py',run_name='__main__')"
