'use strict';
const studioQuestions=adaptiveQuestions;
adaptiveQuestions=function(a){return studioQuestions(a).map(q=>{
if(q.kind==='thirdParty'&&q.target.platform==='microsoft'){q.title='Есть ли среди приложений и сайтов, связанных с Вашим Microsoft аккаунтом, те, которыми Вы больше не пользуетесь?';q.options=[O('yes','Все приложения знакомы и нужны либо список пуст',1),O('old','Есть знакомые приложения, которыми больше не пользуюсь',.8),O('foreign','Есть незнакомые приложения',0),O('unknown','Не проверял(а)')];}
return q;});};
const studioInstruction=instructionFor;
instructionFor=function(q,a){let g={...studioInstruction(q,a)};
if(q.kind==='breachType')g.inspect='На странице результата проверки утечки откройте запись сервиса и найдите «Compromised Data» — состав раскрытых данных. Passwords означает пароли; email addresses и phone numbers — адреса и телефоны. Если состав непонятен, выберите «Тип неясен».';
if(q.kind==='permissions'&&['android','tablet'].includes(q.target.platform)){g.inspect='Откройте настройки телефона → Конфиденциальность → Диспетчер разрешений. По очереди проверьте камеру, микрофон, фотографии и местоположение.';g.steps=g.steps.filter(s=>!s.includes('расширени')&&!s.includes('Chrome:'));}
if(q.kind==='remote'&&q.target.platform==='windows')g.inspect='Откройте Пуск → Параметры → Приложения → Установленные приложения. Проверьте знакомые Вам программы удалённого доступа. Затем Параметры → Система → Удалённый рабочий стол. Если назначение программы неизвестно, не удаляйте её наугад; на рабочем компьютере уточните у администратора.';
return g;};
const studioRender=renderResult;
renderResult=function(){studioRender();root.classList.add('studio');
root.querySelectorAll('.journey-step').forEach(card=>{
const content=card.querySelector('.subtask-content'),parts=[...card.querySelectorAll('.guide-part')];
if(!content)return;
const tabs=document.createElement('div');tabs.className='studio-tabs';
parts.forEach((part,i)=>{const title=part.querySelector('summary b')?.textContent||'Действие';const b=document.createElement('button');b.textContent=title.replace(/\n/g,' ');b.className='studio-tab';b.type='button';b.setAttribute('aria-pressed',String(i===0));b.setAttribute('aria-controls','studio-part-'+card.dataset.step.replace(/[^a-z0-9]/gi,'-')+'-'+i);part.id=b.getAttribute('aria-controls');b.onclick=()=>{parts.forEach((x,j)=>{x.open=true;x.hidden=i!==j;});[...tabs.children].forEach((x,j)=>x.setAttribute('aria-pressed',String(i===j)));};tabs.append(b);part.open=true;part.hidden=i!==0;
part.querySelector(':scope > summary').hidden=true;
part.querySelectorAll('.guide-edition').forEach(x=>x.hidden=true);
const inspect=part.querySelector('.guide-inspect');if(inspect)inspect.hidden=true;
});content.prepend(tabs);tabs.firstElementChild?.setAttribute('aria-pressed','true');
card.addEventListener('toggle',()=>{if(card.open)root.querySelectorAll('.journey-step').forEach(x=>{if(x!==card)x.open=false;});});
});
};

// Content changes preserve answer keys and the existing index model.
const completeQuestions=adaptiveQuestions;
adaptiveQuestions=function(a){return completeQuestions(a).map(q=>{
 const p=q.target?.platform;
 if(q.kind==='permissions'){
  const desktop=['windows','mac'].includes(p);
  q.title=desktop?'Проверяли ли Вы доступ приложений к данным и расширения браузера на '+q.target.title+'?':'Проверяли ли Вы доступ приложений к камере, микрофону, фотографиям и местоположению на '+q.target.title+'?';
  q.options=q.options.map(o=>({...o,label:o.value==='yes'?(desktop?'Проверил(а): разрешения и расширения нужны':'Проверил(а): приложениям разрешён только нужный доступ'):o.value==='no'?(desktop?'Есть лишние разрешения или ненужные расширения':'Есть лишний доступ к данным'):o.label}));
 }
 if(q.kind==='lock'&&['windows','mac'].includes(p)){
  q.title='Защищён ли вход на '+q.target.title+' отдельным надёжным паролем или PIN?';
  q.options=q.options.map(o=>({...o,label:o.value==='strong'?'Длинный отдельный пароль или непредсказуемый PIN от 6 цифр':o.label}));
 }
 if(q.kind==='breachType'){
  q.title='Какие данные указаны в описании найденной утечки?';
  q.options=q.options.map(o=>({...o,label:o.value==='stealer'?'Прямо указано: данные украдены вредоносной программой':o.label}));
  q.help='Смотрите состав данных и описание записи. Незнакомое название сервиса само по себе не означает заражение устройства.';
 }
 if(q.kind==='passwordCoverage')q.help='Проверьте почту, аккаунт устройства, мессенджеры и другие важные сервисы. Вход по ключу доступа не требует создания обычного пароля.';
 if(q.kind==='governmentAccess')q.title='Проверяли ли Вы устройства с доступом к Госуслугам и запасные способы входа?';
 if(q.kind==='savedPayments')q.options=q.options.map(o=>({...o,label:o.value==='yes'?'Проверил(а): сохранённые карты и устройства мне нужны':o.value==='no'?'Есть лишняя карта, устройство или покупка без подтверждения':o.label}));
 return q;
});};
const completeInstruction=instructionFor;
instructionFor=function(q,a){const p=q.target?.platform,k=q.kind;let g={...completeInstruction(q,a)};
 if(k==='breachType'){
  g.inspect='В результате Have I Been Pwned откройте описание утечки: найдите «Compromised data» (какие данные раскрыты). Passwords — пароли; email addresses — адреса почты; phone numbers — телефоны. Отдельно прочитайте описание: упомянут ли infostealer или stealer logs.';
  g.steps=[g.inspect,'Выбирайте «данные украдены вредоносной программой», только если это прямо указано в записи. Если смысл непонятен, выберите «Тип неясен».','Не скачивайте базы утечек и не вводите старые пароли. При явном указании на кражу с устройства используйте первые действия с другого доверенного устройства.'];
 }
 if(k==='permissions'&&['android','tablet'].includes(p)){
  g.inspect='Настройки → «Безопасность и конфиденциальность» → «Конфиденциальность» → «Диспетчер разрешений». Если путь отличается, в поиске настроек введите «Разрешения».';
  g.steps=[g.inspect,'По очереди откройте «Камера», «Микрофон», «Фото и видео», «Местоположение». Посмотрите, какие приложения имеют доступ.','Нажмите на приложение и оставьте только нужный доступ: например, «Только во время использования», выбранные фото или «Не разрешать», если такая возможность предлагается.','Другой путь: Настройки → «Приложения» → нужное приложение → «Разрешения». Не отключайте необходимые Вам средства доступности наугад.','Вернитесь в список и проверьте результат. Повторите для остальных разрешений; нужные функции приложений должны работать.'];
  g.inspectBlocks=[{title:'Что проверить',text:'Здесь только разрешения приложений Android. Доступ калькулятора к микрофону обычно не нужен; доступ камеры к съёмке ожидаем. Ненужный доступ уберите, не отключая нужные функции.'}];g.url='https://support.google.com/android/answer/9431959?hl=ru';
 }
 if(k==='permissions'&&p==='windows'){
  g.inspect='Пуск → «Параметры» → «Конфиденциальность и безопасность» (Windows 11) или «Конфиденциальность» (Windows 10). Откройте «Камера», затем «Микрофон» и «Расположение».';
  g.steps=[g.inspect,'Проверьте приложения и доступные переключатели. Уберите ненужный доступ; для классических программ система может предлагать общий переключатель вместо отдельного для каждой программы.','В каждом используемом браузере откройте меню → «Расширения» → управление расширениями. В Firefox: «Дополнения и темы» → «Расширения».','Откройте сведения о незнакомом расширении: проверьте назначение и разрешённые сайты. Ненужное отключите или удалите штатной кнопкой.','Повторно проверьте списки. Оставьте необходимые разрешения и убедитесь, что нужные программы работают.'];
 }
 if(k==='remote'&&p==='windows'){
  g.inspect='Пуск → «Параметры» → «Приложения» → «Установленные приложения» (Windows 11) или «Приложения и возможности» (Windows 10). Просмотрите программы удалённого доступа. Затем «Параметры» → «Система» → «Удалённый рабочий стол».';
  g.steps=[g.inspect,'Уточните назначение каждой программы удалённого доступа. Знакомая рабочая программа не означает взлом. На рабочем компьютере согласуйте действия с администратором.','В Windows Home сервер удалённого рабочего стола не поддерживается, но сторонние программы всё равно могут работать. Отсутствие этого пункта не завершает проверку программ.','Если посторонний управляет компьютером прямо сейчас, отключите его от сети и откройте бесплатные первые действия с другого доверенного устройства. Новые пароли на подозрительном компьютере не вводите.','Удаляйте только подтверждённо ненужное управление штатным способом. Если назначение неизвестно, сохраните затруднение и получите помощь.'];g.url='https://support.microsoft.com/en-us/windows/experience/connectivity-networking/how-to-use-remote-desktop';
 }
 if(k==='remote'&&p==='mac'){
  g.inspect='Меню Apple → «Системные настройки» → «Основные» → «Общий доступ»: проверьте «Общий экран», «Удалённое управление» и «Удалённый вход». Затем «Конфиденциальность и безопасность» → «Универсальный доступ» и «Запись экрана».';
  g.steps=[g.inspect,'Просмотрите приложения с правом управлять компьютером и записывать экран. Уточните назначение каждого. Нужное управление работодателя согласуйте с администратором.','Откройте Finder → «Программы» и проверьте установленные средства удалённого доступа. Отсутствие включённого «Общего экрана» не исключает стороннее приложение.','Отключите только лишний доступ. При подозрении на действующее постороннее управление отсоедините устройство от сети и продолжите с другого доверенного устройства.','Снова откройте перечисленные разделы: назначения всех оставшихся разрешений должны быть понятны.'];
 }
 if(k==='number')g.title='Подготовьте запасной доступ при потере номера';
 if(k==='find')g.title='Проверьте поиск и блокировку: '+q.target.title;
 if(k==='oldMail'){
  g.inspect='Откройте настройки безопасности каждого важного аккаунта. Найдите «Восстановление доступа», «Способы подтверждения» или «Резервная почта». Это адреса для возврата доступа, а не список почт в приложении.';
  g.steps=[g.inspect,'Google: myaccount.google.com → «Безопасность» → резервный адрес. Microsoft: account.microsoft.com/security → дополнительные параметры → способы подтверждения. Apple: «Настройки» → Ваше имя → «Вход и безопасность»; проверьте доверенные номера и контакты восстановления.','Яндекс: id.yandex.ru → «Безопасность» → способы восстановления. Mail: account.mail.ru → «Безопасность» → способы восстановления. Для другого сервиса используйте его настройки безопасности и официальную справку.','Сверьте указанные адреса только у себя. Попробуйте открыть каждую нужную запасную почту на доверенном устройстве, сохраняя текущий доступ.','Сначала добавьте и подтвердите новый доступный способ, затем удалите ненужный старый. Не создавайте замкнутую цепочку, когда две почты восстанавливаются только друг через друга.'];
 }
 // An instruction must not repeat its inspection paragraph as successive actions.
 g.steps=[...new Set(g.steps)].filter(Boolean);
 g.edition='Редакция 02.12.2026';
 return g;
};
