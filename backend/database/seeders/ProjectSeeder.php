<?php

namespace Database\Seeders;

use App\Models\Project;
use Illuminate\Database\Seeder;

class ProjectSeeder extends Seeder
{
    public function run(): void
    {
        $projects = [
            [1, 'きれいな水プロジェクト', 'ケニア', 'アフリカ', '安全な飲料水を届けるための井戸建設プロジェクト。地域住民が清潔な水にアクセスできるようになります。', '💧', '🇰🇪', 100000, 67000, 25, 5],
            [2, '学校建設プロジェクト', 'カンボジア', 'アジア', '子どもたちに教育機会を提供するための学校を建設。未来の世代に学びの場を届けます。', '🏫', '🇰🇭', 150000, 89000, 40, 4],
            [3, '食料支援プログラム', 'エチオピア', 'アフリカ', '飢餓に苦しむ家族への栄養食料パッケージの配布。命をつなぐ食事を届けます。', '🍚', '🇪🇹', 80000, 45000, 50, 3],
            [4, '医療支援プロジェクト', 'バングラデシュ', 'アジア', '農村部にクリニックを設置し、医薬品を供給。適切な医療へのアクセスを実現します。', '🏥', '🇧🇩', 120000, 78000, 65, 2],
            [5, '森林再生プロジェクト', 'マダガスカル', 'アフリカ', '伐採された熱帯雨林の再生と地域コミュニティ支援。自然と人の共存を目指します。', '🌳', '🇲🇬', 200000, 112000, 75, 1],
            [6, '災害復興支援', 'ネパール', 'アジア', '自然災害からの復興を支援。住居の再建と生活基盤の回復をサポートします。', '🏠', '🇳🇵', 180000, 95000, 85, 1],
        ];
        foreach ($projects as $values) {
            $data = array_combine(['id', 'name', 'country', 'region', 'description', 'emoji', 'flag', 'goal', 'initial_amount', 'return_percent', 'luck_stars'], $values);
            Project::unguarded(fn () => Project::firstOrCreate(['id' => $data['id']], array_diff_key($data, ['id' => true])));
        }
    }
}
