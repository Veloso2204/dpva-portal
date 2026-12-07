<?php

namespace Database\Seeders;

use App\Models\Certificate;
use App\Models\Officer;
use Illuminate\Database\Seeder;

class RosterSeeder extends Seeder
{
    /**
     * Cria o quadro de efetivos de demonstração (36 agentes fictícios) e emite
     * os respetivos certificados e formações.
     * Idempotente: se ja foi importado (existe o distintivo 190), nao repete.
     */
    public function run(): void
    {
        if (Officer::where('badge', '190')->where('name', 'Owen Fletcher')->exists()) {
            return;
        }

        // Import inicial do efetivo — limpa agentes e certificados antigos.
        Certificate::query()->delete();
        Officer::query()->delete();

        foreach ($this->roster() as $a) {
            $officer = Officer::create([
                'name' => $a['name'], 'rank' => $a['rank'], 'badge' => $a['badge'],
                'division' => $a['division'], 'units' => $a['units'], 'status' => $a['status'],
                'photo' => $a['photo'], 'joined' => $a['joined'], 'role' => $a['role'],
                'username' => $a['username'], 'uid' => $a['uid'], 'email' => $a['email'],
                'password' => 'dpva123', 'is_fto' => $a['is_fto'], 'is_provisional' => $a['is_provisional'],
                // As contas de demonstração entram logo; as restantes mudam a password no 1.º login.
                'must_change_password' => ! in_array($a['username'], ['helena.matos', 'beatriz.lobato', 'caio.moreira'], true),
                'bio' => $a['rank'].' do Departamento de Policia de Vila Aurora.',
            ]);
            $name = $a['rank'].' '.$a['name'];
            foreach ($a['certs'] as $t) {
                Certificate::create(['officer_id' => $officer->id, 'officer_name' => $name, 'title' => $t, 'kind' => 'Certificado', 'issued_by' => 'Comando DPVA']);
            }
            foreach ($a['forms'] as $t) {
                Certificate::create(['officer_id' => $officer->id, 'officer_name' => $name, 'title' => $t, 'kind' => 'Formação', 'issued_by' => 'Comando DPVA']);
            }
        }
    }

    private function roster(): array
    {
        return [
            ['name'=>'Helena Matos','rank'=>'Chefe','badge'=>'101','division'=>'Chefia','units'=>['Unidade de Trânsito'],'status'=>'EM SERVIÇO','photo'=>'#1c3160','joined'=>'2026-04-18','role'=>'admin','username'=>'helena.matos','uid'=>'VA-238AFE20','email'=>'helena.matos@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>['Mike', 'Tango', 'Alpha'],'forms'=>['Radar', 'Close-Quarters Battle', 'Suporte Básico de Vida', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo', 'Carreira de Tiro', 'MDT', 'Negociação']],
            ['name'=>'Duarte Quintela','rank'=>'Chefe','badge'=>'102','division'=>'Chefia','units'=>['Unidade de Trânsito'],'status'=>'EM SERVIÇO','photo'=>'#152443','joined'=>'2026-04-18','role'=>'admin','username'=>'duarte.quintela','uid'=>'VA-A73BFE5E','email'=>'duarte.quintela@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>['Mike', 'Tango', 'Alpha'],'forms'=>['Radar', 'Close-Quarters Battle', 'Suporte Básico de Vida', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo', 'Carreira de Tiro', 'MDT', 'Negociação']],
            ['name'=>'Marta Seabra','rank'=>'Tenente','badge'=>'105','division'=>'Supervisão','units'=>['Unidade de Trânsito'],'status'=>'EM SERVIÇO','photo'=>'#0f1a30','joined'=>'2026-04-18','role'=>'agent','username'=>'marta.seabra','uid'=>'VA-A8E62881','email'=>'marta.seabra@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>['Mike', 'Tango', 'Alpha'],'forms'=>['Radar', 'Close-Quarters Battle', 'Suporte Básico de Vida', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo', 'Carreira de Tiro', 'MDT', 'Negociação']],
            ['name'=>'Tomás Albergaria','rank'=>'Tenente','badge'=>'106','division'=>'Supervisão','units'=>['Unidade de Trânsito', 'Investigação'],'status'=>'EM SERVIÇO','photo'=>'#c8952b','joined'=>'2026-04-18','role'=>'agent','username'=>'tomas.albergaria','uid'=>'VA-4532FC9F','email'=>'tomas.albergaria@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>['Mike', 'Tango', 'Alpha'],'forms'=>['Radar', 'Close-Quarters Battle', 'Suporte Básico de Vida', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo', 'Carreira de Tiro', 'MDT', 'Negociação']],
            ['name'=>'Raul Fontoura','rank'=>'Sargento','badge'=>'107','division'=>'Supervisão','units'=>['Unidade de Trânsito'],'status'=>'EM SERVIÇO','photo'=>'#1c3160','joined'=>'2026-04-18','role'=>'agent','username'=>'raul.fontoura','uid'=>'VA-705CB0B1','email'=>'raul.fontoura@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>['Mike', 'Tango', 'Alpha'],'forms'=>['Radar', 'Close-Quarters Battle', 'Suporte Básico de Vida', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo', 'Carreira de Tiro', 'MDT', 'Negociação']],
            ['name'=>'Beatriz Lobato','rank'=>'Sargento','badge'=>'108','division'=>'Supervisão','units'=>['Unidade de Trânsito'],'status'=>'EM SERVIÇO','photo'=>'#152443','joined'=>'2026-04-18','role'=>'agent','username'=>'beatriz.lobato','uid'=>'VA-B3590309','email'=>'beatriz.lobato@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>['Mike', 'Tango'],'forms'=>['Radar', 'Close-Quarters Battle', 'Suporte Básico de Vida', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo', 'Carreira de Tiro', 'MDT', 'Negociação']],
            ['name'=>'Nuno Carrilho','rank'=>'Coordenador','badge'=>'112','division'=>'Coordenação','units'=>['Unidade de Trânsito'],'status'=>'EM SERVIÇO','photo'=>'#0f1a30','joined'=>'2026-04-18','role'=>'admin','username'=>'nuno.carrilho','uid'=>'VA-2CE500F1','email'=>'nuno.carrilho@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>['Mike', 'Tango', 'Alpha'],'forms'=>['Radar', 'Close-Quarters Battle', 'Suporte Básico de Vida', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo', 'Carreira de Tiro', 'MDT', 'Negociação']],
            ['name'=>'Leonor Brandão','rank'=>'Coordenador','badge'=>'113','division'=>'Coordenação','units'=>['Unidade de Trânsito'],'status'=>'EM SERVIÇO','photo'=>'#c8952b','joined'=>'2026-04-18','role'=>'agent','username'=>'leonor.brandao','uid'=>'VA-CCAA63E3','email'=>'leonor.brandao@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>['Mike', 'Tango'],'forms'=>['Radar', 'Close-Quarters Battle', 'Suporte Básico de Vida', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo', 'Carreira de Tiro', 'MDT', 'Negociação']],
            ['name'=>'Diego Navarro','rank'=>'Agente Principal I','badge'=>'143','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#1c3160','joined'=>'2026-04-18','role'=>'agent','username'=>'diego.navarro','uid'=>'VA-BBDA5CA7','email'=>'diego.navarro@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>[],'forms'=>['Radar', 'Suporte Básico de Vida', 'Perseguição de Veículo', 'MDT']],
            ['name'=>'Erik Lindqvist','rank'=>'Agente III','badge'=>'150','division'=>'Patrulha','units'=>['Unidade de Trânsito'],'status'=>'EM SERVIÇO','photo'=>'#152443','joined'=>'2026-05-10','role'=>'agent','username'=>'erik.lindqvist','uid'=>'VA-DE7C1215','email'=>'erik.lindqvist@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>['Mike'],'forms'=>['Radar', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo']],
            ['name'=>'Ricardo Peixoto','rank'=>'Agente III','badge'=>'151','division'=>'Patrulha','units'=>['Unidade de Trânsito'],'status'=>'EM SERVIÇO','photo'=>'#0f1a30','joined'=>'2026-04-18','role'=>'agent','username'=>'ricardo.peixoto','uid'=>'VA-9AF27AC2','email'=>'ricardo.peixoto@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>['Mike'],'forms'=>['Perseguição de Veículo']],
            ['name'=>'Gonçalo Teixeira','rank'=>'Agente II','badge'=>'160','division'=>'Patrulha','units'=>[],'status'=>'LICENÇA','photo'=>'#c8952b','joined'=>'2026-04-18','role'=>'agent','username'=>'goncalo.teixeira','uid'=>'VA-33C5CCC8','email'=>'goncalo.teixeira@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>['Radar', 'Abordagem de Alto Risco', 'Perseguição de Veículo']],
            ['name'=>'Filipe Amaral','rank'=>'Agente II','badge'=>'161','division'=>'Patrulha','units'=>[],'status'=>'LICENÇA','photo'=>'#1c3160','joined'=>'2026-04-18','role'=>'agent','username'=>'filipe.amaral','uid'=>'VA-21B2C795','email'=>'filipe.amaral@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>[]],
            ['name'=>'Mateo Ribeiro','rank'=>'Agente II','badge'=>'162','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#152443','joined'=>'2026-05-09','role'=>'agent','username'=>'mateo.ribeiro','uid'=>'VA-50CB9FB4','email'=>'mateo.ribeiro@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>[],'forms'=>['Suporte Básico de Vida', 'Perseguição Apeada', 'Perseguição de Veículo']],
            ['name'=>'Zé Carvalhal','rank'=>'Agente II','badge'=>'163','division'=>'Patrulha','units'=>[],'status'=>'LICENÇA','photo'=>'#0f1a30','joined'=>'2026-04-18','role'=>'agent','username'=>'ze.carvalhal','uid'=>'VA-9CDD5377','email'=>'ze.carvalhal@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>[]],
            ['name'=>'Artur Meireles','rank'=>'Agente II','badge'=>'164','division'=>'Patrulha','units'=>[],'status'=>'FORA DE SERVIÇO','photo'=>'#c8952b','joined'=>'2026-04-18','role'=>'agent','username'=>'artur.meireles','uid'=>'VA-DEBC2E99','email'=>'artur.meireles@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>[]],
            ['name'=>'Vasco Pestana','rank'=>'Agente II','badge'=>'165','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#1c3160','joined'=>'2026-04-18','role'=>'agent','username'=>'vasco.pestana','uid'=>'VA-28710863','email'=>'vasco.pestana@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>[]],
            ['name'=>'Greta Hoffmann','rank'=>'Agente II','badge'=>'166','division'=>'Patrulha','units'=>['Unidade de Trânsito'],'status'=>'EM SERVIÇO','photo'=>'#152443','joined'=>'2026-05-10','role'=>'agent','username'=>'greta.hoffmann','uid'=>'VA-C30E0415','email'=>'greta.hoffmann@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>['Mike'],'forms'=>['Radar', 'Abordagem de Alto Risco', 'Perseguição de Veículo', 'Negociação']],
            ['name'=>'Nathan Brooks','rank'=>'Agente II','badge'=>'167','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#0f1a30','joined'=>'2026-05-10','role'=>'agent','username'=>'nathan.brooks','uid'=>'VA-43BC953B','email'=>'nathan.brooks@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>['Radar', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo']],
            ['name'=>'Caio Moreira','rank'=>'Agente II','badge'=>'168','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#c8952b','joined'=>'2026-05-10','role'=>'agent','username'=>'caio.moreira','uid'=>'VA-602E384E','email'=>'caio.moreira@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>['Radar', 'Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo']],
            ['name'=>'Hugo Barreiros','rank'=>'Agente II','badge'=>'169','division'=>'Patrulha','units'=>[],'status'=>'FORA DE SERVIÇO','photo'=>'#1c3160','joined'=>'2026-05-11','role'=>'agent','username'=>'hugo.barreiros','uid'=>'VA-0B9DBFF5','email'=>'hugo.barreiros@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>[]],
            ['name'=>'André Falcão','rank'=>'Agente I','badge'=>'170','division'=>'Patrulha','units'=>[],'status'=>'LICENÇA','photo'=>'#152443','joined'=>'2026-05-10','role'=>'agent','username'=>'andre.falcao','uid'=>'VA-D743048F','email'=>'andre.falcao@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>[]],
            ['name'=>'Tiago Rebelo','rank'=>'Agente I','badge'=>'171','division'=>'Patrulha','units'=>[],'status'=>'FORA DE SERVIÇO','photo'=>'#0f1a30','joined'=>'2026-05-10','role'=>'agent','username'=>'tiago.rebelo','uid'=>'VA-51695718','email'=>'tiago.rebelo@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>[]],
            ['name'=>'Rui Saldanha','rank'=>'Agente I','badge'=>'173','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#c8952b','joined'=>'2026-08-03','role'=>'agent','username'=>'rui.saldanha','uid'=>'VA-608B74D9','email'=>'rui.saldanha@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>['Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo']],
            ['name'=>'Samuel Prates Lacerda','rank'=>'Agente I','badge'=>'174','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#1c3160','joined'=>'2026-05-24','role'=>'agent','username'=>'samuel.lacerda','uid'=>'VA-793C7180','email'=>'samuel.lacerda@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>['Perseguição Apeada']],
            ['name'=>'Olivia Grant','rank'=>'Agente I','badge'=>'175','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#152443','joined'=>'2026-08-03','role'=>'agent','username'=>'olivia.grant','uid'=>'VA-5715CBC7','email'=>'olivia.grant@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>['Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo']],
            ['name'=>'Bernardo Cunha','rank'=>'Agente I','badge'=>'176','division'=>'Patrulha','units'=>[],'status'=>'LICENÇA','photo'=>'#0f1a30','joined'=>'2026-07-17','role'=>'agent','username'=>'bernardo.cunha','uid'=>'VA-507C6EC1','email'=>'bernardo.cunha@dpva.rp','is_fto'=>true,'is_provisional'=>false,'certs'=>[],'forms'=>['Radar', 'Abordagem de Alto Risco']],
            ['name'=>'Ethan Reyes','rank'=>'Agente I','badge'=>'177','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#c8952b','joined'=>'2026-08-04','role'=>'agent','username'=>'ethan.reyes','uid'=>'VA-17193C76','email'=>'ethan.reyes@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>[]],
            ['name'=>'Lucas Vidal','rank'=>'Agente I','badge'=>'178','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#1c3160','joined'=>'2026-08-06','role'=>'agent','username'=>'lucas.vidal','uid'=>'VA-8776A53A','email'=>'lucas.vidal@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>['Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo']],
            ['name'=>'Afonso Tavares','rank'=>'Agente I','badge'=>'179','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#152443','joined'=>'2026-08-03','role'=>'agent','username'=>'afonso.tavares','uid'=>'VA-E7E9AB82','email'=>'afonso.tavares@dpva.rp','is_fto'=>false,'is_provisional'=>false,'certs'=>[],'forms'=>['Abordagem de Alto Risco', 'Perseguição Apeada', 'Perseguição de Veículo']],
            ['name'=>'Owen Fletcher','rank'=>'Agente Provisório','badge'=>'190','division'=>'Patrulha','units'=>[],'status'=>'LICENÇA','photo'=>'#0f1a30','joined'=>'2026-05-09','role'=>'agent','username'=>'owen.fletcher','uid'=>'VA-3F1ECD00','email'=>'owen.fletcher@dpva.rp','is_fto'=>false,'is_provisional'=>true,'certs'=>[],'forms'=>['Abordagem de Alto Risco', 'Perseguição Apeada']],
            ['name'=>'Joel Macedo','rank'=>'Agente Provisório','badge'=>'191','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#c8952b','joined'=>'2026-08-03','role'=>'agent','username'=>'joel.macedo','uid'=>'VA-D43675F2','email'=>'joel.macedo@dpva.rp','is_fto'=>false,'is_provisional'=>true,'certs'=>[],'forms'=>['Perseguição de Veículo']],
            ['name'=>'Rafael Gouveia','rank'=>'Agente Provisório','badge'=>'193','division'=>'Patrulha','units'=>[],'status'=>'EM SERVIÇO','photo'=>'#1c3160','joined'=>'2026-08-06','role'=>'agent','username'=>'rafael.gouveia','uid'=>'VA-8083E3EC','email'=>'rafael.gouveia@dpva.rp','is_fto'=>false,'is_provisional'=>true,'certs'=>[],'forms'=>[]],
            ['name'=>'Noah Whitfield','rank'=>'Agente Provisório','badge'=>'194','division'=>'Patrulha','units'=>[],'status'=>'LICENÇA','photo'=>'#152443','joined'=>'2026-05-10','role'=>'agent','username'=>'noah.whitfield','uid'=>'VA-345BEC59','email'=>'noah.whitfield@dpva.rp','is_fto'=>false,'is_provisional'=>true,'certs'=>[],'forms'=>['Abordagem de Alto Risco']],
            ['name'=>'Luca Benedetti','rank'=>'Agente Provisório','badge'=>'195','division'=>'Patrulha','units'=>[],'status'=>'LICENÇA','photo'=>'#0f1a30','joined'=>'2026-05-10','role'=>'agent','username'=>'luca.benedetti','uid'=>'VA-3F07D82F','email'=>'luca.benedetti@dpva.rp','is_fto'=>false,'is_provisional'=>true,'certs'=>[],'forms'=>[]],
            ['name'=>'Vicente Lopes','rank'=>'Agente Provisório','badge'=>'197','division'=>'Patrulha','units'=>[],'status'=>'LICENÇA','photo'=>'#c8952b','joined'=>'2026-05-24','role'=>'agent','username'=>'vicente.lopes','uid'=>'VA-B27D0CA0','email'=>'vicente.lopes@dpva.rp','is_fto'=>false,'is_provisional'=>true,'certs'=>[],'forms'=>['Perseguição Apeada', 'Perseguição de Veículo']],
        ];
    }
}
