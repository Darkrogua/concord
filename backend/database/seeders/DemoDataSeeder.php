<?php

namespace Database\Seeders;

use App\Enums\AgreementStatus;
use App\Enums\BlockType;
use App\Enums\VoteChoice;
use App\Models\Agreement;
use App\Models\Favorite;
use App\Models\Project;
use App\Models\SectionParticipant;
use App\Models\User;
use App\Models\UserGroup;
use App\Models\UserNotification;
use App\Models\Vote;
use App\Services\UserOnboardingService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

class DemoDataSeeder extends Seeder
{
    public function run(): void
    {
        $this->syncFaces();

        $admin = User::query()->where('email', 'admin@concord.local')->first();
        if (! $admin) {
            return;
        }

        if (Project::query()->where('name', 'Демонстрационные регламенты')->exists()) {
            return;
        }

        $onboarding = app(UserOnboardingService::class);
        $people = collect([
            ['Мария Соколова', 'maria.sokolova@concord.local', '/avatars/maria.jpg'],
            ['Илья Ким', 'ilya.kim@concord.local', '/avatars/ilya.jpg'],
            ['Анна Петрова', 'anna.petrova@concord.local', '/avatars/anna.jpg'],
            ['Сергей Волков', 'sergey.volkov@concord.local', '/avatars/sergey.jpg'],
            ['Ольга Новикова', 'olga.novikova@concord.local', '/avatars/olga.jpg'],
            ['Павел Орлов', 'pavel.orlov@concord.local', null],
            ['Елена Крылова', 'elena.krylova@concord.local', null],
            ['Дмитрий Белов', 'dmitry.belov@concord.local', null],
        ])->mapWithKeys(function (array $row) use ($onboarding) {
            [$name, $email, $avatar] = $row;
            $user = User::query()->firstOrCreate(
                ['email' => $email],
                ['name' => $name, 'password' => 'password', 'avatar_url' => $avatar],
            );
            if ($user->wasRecentlyCreated) {
                $onboarding->setup($user);
            }

            return [$email => $user];
        });

        $dark = User::query()->where('email', 'darkrogua@gmail.com')->first();
        $vasil = User::query()->where('email', 'Vasil.ev81@mail.ru')->first();
        $author = User::query()->where('email', 'author@concord.local')->first();
        $approver = User::query()->where('email', 'approver@concord.local')->first();

        $viewers = array_values(array_filter([$admin, $dark, $vasil, $author, $approver]));

        $regulations = Project::query()->create(['name' => 'Демонстрационные регламенты', 'user_id' => $admin->id]);
        $contracts = Project::query()->create(['name' => 'Договоры с подрядчиками', 'user_id' => $admin->id]);
        $orders = Project::query()->create(['name' => 'Внутренние приказы', 'user_id' => $admin->id]);

        $this->group($admin, 'Юристы', [$people['maria.sokolova@concord.local'], $people['ilya.kim@concord.local'], $people['anna.petrova@concord.local']]);
        $this->group($admin, 'Финансы', [$people['sergey.volkov@concord.local'], $people['olga.novikova@concord.local'], $vasil]);
        $this->group($admin, 'Руководство', array_filter([$people['pavel.orlov@concord.local'], $people['elena.krylova@concord.local'], $dark, $vasil]));
        if ($dark) {
            $this->group($dark, 'Редакция', [$people['anna.petrova@concord.local'], $people['dmitry.belov@concord.local'], $admin]);
        }
        if ($vasil) {
            $this->group($vasil, 'Подрядчики', [$people['ilya.kim@concord.local'], $people['sergey.volkov@concord.local']]);
        }
        $this->group($people['maria.sokolova@concord.local'], 'Договорной отдел', [$admin, $people['ilya.kim@concord.local'], $approver]);

        $maria = $people['maria.sokolova@concord.local'];
        $ilya = $people['ilya.kim@concord.local'];
        $anna = $people['anna.petrova@concord.local'];
        $sergey = $people['sergey.volkov@concord.local'];
        $olga = $people['olga.novikova@concord.local'];
        $pavel = $people['pavel.orlov@concord.local'];
        $elena = $people['elena.krylova@concord.local'];
        $dmitry = $people['dmitry.belov@concord.local'];

        $docs = [
            $this->make($admin, 'Положение о командировках', 'Черновик регламента: суточные, билеты и отчёт в течение трёх дней.', AgreementStatus::Draft, $regulations, now()->addDays(21), [
                $this->section('Общие правила', [$admin], [], 'Командировка согласуется до покупки билетов. Отчёт сдаётся в течение трёх рабочих дней.'),
            ]),
            $this->make($dark ?? $admin, 'Шаблон соглашения о неразглашении', 'Черновик NDA для внешних подрядчиков.', AgreementStatus::Draft, $contracts, now()->addDays(30), [
                $this->section('Текст', array_filter([$dark, $ilya]), [], 'Стороны не передают третьим лицам условия договора и персональные данные сотрудников.'),
            ]),
            $this->make($maria, 'Договор аренды офиса на Лесной', 'Арендодатель прислал редакцию с новой ставкой. Нужен ответ до конца недели.', AgreementStatus::Awaiting, $contracts, now()->addDays(6), [
                $this->section('Юридическая часть', [$admin, $ilya], ['ilya' => VoteChoice::Yes], 'Ставка выросла на 8%. Срок аренды — 11 месяцев с пролонгацией.'),
                $this->section('Финансы', array_filter([$vasil, $olga]), ['olga' => VoteChoice::Yes], 'Обеспечительный платёж равен одной месячной ставке.'),
            ], [$admin, $vasil]),
            $this->make($sergey, 'Счёт на оплату марта', 'Срок оплаты прошёл, бухгалтерия ждёт решение.', AgreementStatus::Awaiting, $orders, now()->subDays(4), [
                $this->section('Оплата', [$admin, $olga], ['olga' => VoteChoice::No], 'В счёте нет расшифровки по позициям. Ольге нужно основание для платежа.'),
            ]),
            $this->make($admin, 'Приказ о квартальной премии', 'Распределение премии между отделами. Ждём всех руководителей.', AgreementStatus::Awaiting, $orders, now()->addDays(2), [
                $this->section('Руководители', [$pavel, $elena, $dark ?? $maria], [
                    'pavel' => VoteChoice::Yes,
                    'elena' => VoteChoice::No,
                ], 'Премия считается от оклада. Елена просит отдельно учесть проектный бонус редакции.'),
            ], [$admin]),
            $this->make($admin, 'Регламент отпусков', 'Все участники ответили «да». Документ закрыт.', AgreementStatus::Completed, $regulations, now()->addDays(40), [
                $this->section('График', [$maria, $pavel, $approver ?? $olga], [
                    'maria' => VoteChoice::Yes,
                    'pavel' => VoteChoice::Yes,
                    'approver' => VoteChoice::Yes,
                ], 'Отпуск планируется на год вперёд. Перенос — только с согласия руководителя.'),
            ], [], true, now()->subDays(2)),
            $this->make($anna, 'Макет публичного сайта', 'Согласование остановлено: есть отказ с комментарием.', AgreementStatus::Completed, null, now()->addDays(10), [
                $this->section('Дизайн', [$admin, $dmitry], [
                    'admin' => VoteChoice::No,
                    'dmitry' => VoteChoice::Yes,
                ], 'На первом экране слишком много текста. Нужен короткий заголовок и одна кнопка.'),
            ], [], false, now()->subDay()),
            $this->make($admin, 'Бюджет третьего квартала', 'Срок вышел, не все успели ответить.', AgreementStatus::Expired, $orders, now()->subDays(12), [
                $this->section('Смета', [$sergey, $vasil ?? $olga], ['sergey' => VoteChoice::Yes], 'Расходы на подрядчиков выросли относительно плана.'),
            ]),
            $this->make($admin, 'Политика паролей, редакция 2024', 'Документ ушёл в архив после замены на новую редакцию.', AgreementStatus::Archived, $regulations, now()->subMonths(2), [
                $this->section('Требования', [$ilya, $dark ?? $maria], [
                    'ilya' => VoteChoice::Yes,
                    'dark' => VoteChoice::Yes,
                ], 'Минимальная длина пароля — 12 символов. Повторное использование запрещено.'),
            ]),
            $this->make($pavel, 'Архив: положение об удалённой работе', 'Старая редакция, участник — администратор.', AgreementStatus::Archived, $regulations, now()->subMonths(5), [
                $this->section('Условия', [$admin, $elena], [
                    'admin' => VoteChoice::Yes,
                    'elena' => VoteChoice::Yes,
                ], 'Удалённая работа согласуется на квартал.'),
            ]),
            $this->make($admin, 'Устаревший шаблон акта', 'Черновик выкинули в корзину.', AgreementStatus::Deleted, null, now()->addDays(3), [
                $this->section('Акт', [], [], 'Пустой шаблон, больше не используется.'),
            ], [], null, null, true),
            $this->make($vasil ?? $sergey, 'Оферта на сопровождение', 'Василию нужно подтверждение от редакции и администратора.', AgreementStatus::Awaiting, $contracts, now()->addDays(9), [
                $this->section('Условия оферты', array_filter([$dark, $admin, $anna]), ['anna' => VoteChoice::Yes], 'Сопровождение включает правки текстов и вёрстку. Срок ответа — два рабочих дня.'),
            ], [$dark]),
            $this->make($olga, 'Акт сверки за полугодие', 'Финансы просят подпись до пятницы.', AgreementStatus::Awaiting, $contracts, now()->addDays(3), [
                $this->section('Сверка', array_filter([$vasil, $admin, $sergey]), ['sergey' => VoteChoice::Yes], 'Расхождение на 14 200 ₽ по счёту 118. Нужно подтвердить, чья это ошибка.'),
            ]),
            $this->make($dmitry, 'Техническое задание на личный кабинет', 'В документе есть фрагмент кода и ссылка на макет.', AgreementStatus::Awaiting, null, now()->addDays(15), [
                $this->section('Интерфейс', [$admin, $anna, $dark ?? $ilya], [], "Экран входа без отдельной карточки.\nКнопка «Войти» стоит под полями и не растягивается на всю ширину."),
            ]),
            $this->make($admin, 'Длинное название согласования, чтобы проверить, как карточка переносит заголовок в списке и не ломает строку', 'Проверка вёрстки длинного заголовка и нескольких разделов.', AgreementStatus::Awaiting, $regulations, now()->addHours(30), [
                $this->section('Первый раздел', [$maria, $ilya], ['maria' => VoteChoice::Yes], 'Короткий текст первого раздела.'),
                $this->section('Второй раздел', [$pavel], [], 'Второй раздел ещё без голоса.'),
                $this->section('Третий раздел', [$elena, $olga], ['olga' => VoteChoice::No], 'Ольга просит убрать обязательное поле «комментарий» для голоса «да».'),
            ]),
            $this->make($dark ?? $anna, 'Гайд по тону текстов', 'Редакция закрыла документ: все сказали «да».', AgreementStatus::Completed, null, now()->addDays(20), [
                $this->section('Тон', array_filter([$admin, $anna, $dmitry]), [
                    'admin' => VoteChoice::Yes,
                    'anna' => VoteChoice::Yes,
                    'dmitry' => VoteChoice::Yes,
                ], 'Пишем короткими фразами. Не обещаем то, чего продукт не делает.'),
            ], [$admin], true, now()->subDays(6)),
            $this->make($vasil ?? $admin, 'Черновик сметы на выставку', 'Василий ещё не отправил смету участникам.', AgreementStatus::Draft, $orders, now()->addDays(18), [
                $this->section('Смета', array_filter([$vasil]), [], 'Стенд, печать и два дня монтажа. Цифры предварительные.'),
            ]),
            $this->make($author ?? $maria, 'Инструкция для нового сотрудника', 'Автор отправил инструкцию согласователю и администратору.', AgreementStatus::Awaiting, $regulations, now()->addDays(8), [
                $this->section('Первая неделя', array_filter([$approver, $admin, $elena]), ['elena' => VoteChoice::Yes], 'Доступы выдаются в первый день. Наставник назначается заранее.'),
            ], [$author, $approver]),
        ];

        foreach ($viewers as $viewer) {
            $this->notify($viewer, $docs);
        }
    }

    private function syncFaces(): void
    {
        $faces = [
            'maria.sokolova@concord.local' => ['Мария Соколова', '/avatars/maria.jpg'],
            'ilya.kim@concord.local' => ['Илья Ким', '/avatars/ilya.jpg'],
            'anna.petrova@concord.local' => ['Анна Петрова', '/avatars/anna.jpg'],
            'sergey.volkov@concord.local' => ['Сергей Волков', '/avatars/sergey.jpg'],
            'olga.novikova@concord.local' => ['Ольга Новикова', '/avatars/olga.jpg'],
            'Vasil.ev81@mail.ru' => ['Евгений Васильев', '/avatars/evgeny.jpg'],
        ];

        foreach ($faces as $email => [$name, $avatar]) {
            User::query()->where('email', $email)->update([
                'name' => $name,
                'avatar_url' => $avatar,
            ]);
        }
    }

    private function group(User $owner, string $name, array $members): void
    {
        $group = UserGroup::query()->create(['name' => $name, 'user_id' => $owner->id]);
        foreach ($members as $member) {
            if ($member instanceof User && $member->id !== $owner->id) {
                $group->members()->create(['user_id' => $member->id]);
            }
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $sections
     * @param  array<int, User|null>  $favorites
     */
    private function make(
        ?User $author,
        string $title,
        string $description,
        AgreementStatus $status,
        ?Project $project,
        Carbon $deadline,
        array $sections,
        array $favorites = [],
        ?bool $approved = null,
        ?Carbon $completedAt = null,
        bool $trash = false,
    ): ?Agreement {
        if (! $author) {
            return null;
        }

        $signature = $author->signatures()->where('is_active', true)->first()
            ?? $author->signatures()->first();
        if (! $signature) {
            return null;
        }

        $agreement = Agreement::query()->create([
            'title' => $title,
            'description' => $description,
            'author_id' => $author->id,
            'signature_id' => $signature->id,
            'project_id' => $project?->id,
            'deadline' => $deadline,
            'publish_date' => $status === AgreementStatus::Draft ? null : now()->subDays(3),
            'status' => $status,
            'is_approved' => $approved,
            'completed_at' => $completedAt,
        ]);

        foreach ($sections as $index => $sectionData) {
            $section = $agreement->sections()->create([
                'name' => $sectionData['name'],
                'order' => $index,
                'completion_condition' => 'all',
                'participants_see_each_other' => true,
                'show_results_before_vote' => false,
                'is_approved' => $approved,
                'approved_at' => $approved ? $completedAt : null,
            ]);

            foreach ($sectionData['blocks'] as $blockIndex => $body) {
                $section->blocks()->create([
                    'type' => $blockIndex === 1 ? BlockType::Links : BlockType::Text,
                    'title' => $blockIndex === 0 ? $sectionData['name'] : 'Материалы',
                    'content' => $blockIndex === 1
                        ? ['body' => $body, 'url' => 'https://concord.dc/share/demo']
                        : ['body' => $body],
                    'order' => $blockIndex,
                ]);
            }

            foreach ($sectionData['participants'] as $emailKey => $participant) {
                if (! $participant instanceof User) {
                    continue;
                }
                $participantSignature = $participant->signatures()->where('is_active', true)->first()
                    ?? $participant->signatures()->first();
                if (! $participantSignature) {
                    continue;
                }
                SectionParticipant::query()->create([
                    'section_id' => $section->id,
                    'user_id' => $participant->id,
                    'signature_id' => $participantSignature->id,
                ]);
                $vote = $sectionData['votes'][$emailKey] ?? null;
                if ($vote instanceof VoteChoice) {
                    Vote::query()->create([
                        'section_id' => $section->id,
                        'user_id' => $participant->id,
                        'signature_id' => $participantSignature->id,
                        'vote' => $vote,
                        'comment' => $vote === VoteChoice::No ? 'Нужно поправить формулировку и прислать ещё раз.' : null,
                    ]);
                }
            }
        }

        foreach ($favorites as $fan) {
            if ($fan instanceof User) {
                Favorite::query()->firstOrCreate([
                    'user_id' => $fan->id,
                    'agreement_id' => $agreement->id,
                ]);
            }
        }

        if ($trash) {
            $agreement->delete();
        }

        return $agreement;
    }

    /**
     * @param  array<int, User>  $participants
     * @param  array<string, VoteChoice>  $votes
     * @return array<string, mixed>
     */
    private function section(string $name, array $participants, array $votes, string $body): array
    {
        $mapped = [];
        $voteMap = [];
        foreach ($participants as $participant) {
            if (! $participant instanceof User) {
                continue;
            }
            $key = (string) $participant->id;
            $mapped[$key] = $participant;
        }
        foreach ($votes as $alias => $choice) {
            $person = match ($alias) {
                'ilya' => User::query()->where('email', 'ilya.kim@concord.local')->first(),
                'olga' => User::query()->where('email', 'olga.novikova@concord.local')->first(),
                'pavel' => User::query()->where('email', 'pavel.orlov@concord.local')->first(),
                'elena' => User::query()->where('email', 'elena.krylova@concord.local')->first(),
                'maria' => User::query()->where('email', 'maria.sokolova@concord.local')->first(),
                'sergey' => User::query()->where('email', 'sergey.volkov@concord.local')->first(),
                'anna' => User::query()->where('email', 'anna.petrova@concord.local')->first(),
                'dmitry' => User::query()->where('email', 'dmitry.belov@concord.local')->first(),
                'admin' => User::query()->where('email', 'admin@concord.local')->first(),
                'dark' => User::query()->where('email', 'darkrogua@gmail.com')->first(),
                'approver' => User::query()->where('email', 'approver@concord.local')->first(),
                default => null,
            };
            if ($person) {
                $voteMap[(string) $person->id] = $choice;
            }
        }

        return [
            'name' => $name,
            'participants' => $mapped,
            'votes' => $voteMap,
            'blocks' => [$body, 'Черновик и комментарии лежат рядом с документом.'],
        ];
    }

    /**
     * @param  array<int, Agreement|null>  $docs
     */
    private function notify(User $user, array $docs): void
    {
        $samples = [
            ['vote', 'Новый голос', 'Мария Соколова ответила «да» в договоре аренды.', false],
            ['comment', 'Отказ с комментарием', 'Елена Крылова просит учесть проектный бонус.', false],
            ['deadline', 'Срок сегодня', 'У приказа о премии осталось меньше двух дней.', false],
            ['completed', 'Документ закрыт', 'Регламент отпусков согласован всеми участниками.', true],
            ['mention', 'Вас добавили', 'Вы участник раздела «Сверка» в акте за полугодие.', true],
        ];

        foreach ($samples as $index => [$type, $title, $message, $read]) {
            $doc = $docs[$index] ?? null;
            UserNotification::query()->create([
                'user_id' => $user->id,
                'type' => $type,
                'title' => $title,
                'message' => $message,
                'data' => $doc ? ['agreement_id' => $doc->id] : null,
                'read_at' => $read ? now()->subHours(5) : null,
            ]);
        }
    }
}
