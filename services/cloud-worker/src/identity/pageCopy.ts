import type { AssistantScope } from '../assistants/assistants';

export type Notice =
  | 'expired'
  | 'unknownAssistant'
  | 'cloudOff'
  | 'subscriptionEnded'
  | 'unavailable'
  | 'nothingToDelete'
  | 'nothingDeleted'
  | 'accountDeleted';

export interface PageCopy {
  signInTitle: string;
  signInBody: string;
  signInForAssistant: string;
  continueWith: string;
  connectTitle: string;
  connectBody: string;
  scopes: Record<AssistantScope, { name: string; detail: string }>;
  chooseOne: string;
  onThisComputer: string;
  connect: string;
  cancel: string;
  afterwards: string;
  deleteTitle: string;
  signInToDelete: string;
  deleteBody: string;
  deleteConfirm: string;
  connectPhoneTitle: string;
  connectPhoneBody: string;
  connectPhoneButton: string;
  returnTitle: string;
  returnBody: string;
  returnButton: string;
  confirmSignInFirst: string;
  addSignInNow: string;
  notices: Record<Notice, { title: string; body: string }>;
}

const EN: PageCopy = {
  signInTitle: 'Sign in to Musclog Cloud',
  signInBody:
    'This is only used to recognise you. Musclog does not ask for your name or email address.',
  signInForAssistant: 'To connect {assistant}, sign in the same way as in the Musclog app.',
  continueWith: 'Continue with {provider}',
  connectTitle: 'Connect {assistant} to Musclog',
  connectBody:
    'Choose what {assistant} may use. This is data about your health, and what it reads is then handled under its own privacy policy, not ours.',
  scopes: {
    food: {
      name: 'Food',
      detail: 'Read your food diary, foods and targets. Add, change and delete entries.',
    },
    body: {
      name: 'Body weight',
      detail: 'Read your weigh-ins. Add, change and delete them.',
    },
    workouts: {
      name: 'Workouts',
      detail: 'Read your finished workouts. It cannot change them.',
    },
  },
  chooseOne: 'Choose at least one to connect.',
  onThisComputer:
    'This connects a program on this computer. Continue only if you just started it yourself.',
  connect: 'Connect',
  cancel: 'Cancel',
  afterwards:
    'You go back to {host}. You can disconnect it at any time in Musclog, under Settings → Musclog Cloud.',
  deleteTitle: 'Delete your Musclog Cloud account',
  signInToDelete:
    'Sign in the same way as in the Musclog app. Nothing is deleted until you confirm it on the next page.',
  deleteBody:
    'The copy of your data on the server and your account are deleted now, and every phone and assistant is disconnected. Your phones keep everything they have. This cannot be undone. It does not cancel Musclog Iron: you do that in your App Store or Google Play account.',
  deleteConfirm: 'Delete my account',
  connectPhoneTitle: 'Connect {phone} to Musclog Cloud?',
  connectPhoneBody:
    'It gets everything you have synced. Continue only if you just started this yourself in the Musclog app.',
  connectPhoneButton: 'Connect this phone',
  returnTitle: 'Back to Musclog',
  returnBody: 'Tap the button to finish in the app.',
  returnButton: 'Open Musclog',
  confirmSignInFirst: 'First confirm it is you: sign in with a method your account already has.',
  addSignInNow: 'Now sign in with the account you want to add.',
  notices: {
    expired: {
      title: 'This page has expired',
      body: 'Close it and start again from Musclog or from your assistant.',
    },
    unknownAssistant: {
      title: 'This app cannot connect',
      body: 'Musclog Cloud works with ChatGPT, Claude and programs on your own computer. If you came from one of those, start again from there.',
    },
    cloudOff: {
      title: 'No Musclog Cloud account found',
      body: 'Turn it on in the Musclog app first, under Settings → Musclog Cloud. Then connect again and sign in the same way as in the app.',
    },
    subscriptionEnded: {
      title: 'Musclog Iron has ended',
      body: 'Musclog Cloud is part of Musclog Iron. Renew it in the Musclog app and connect again.',
    },
    unavailable: {
      title: 'That did not work',
      body: 'Try again in a few minutes.',
    },
    nothingToDelete: {
      title: 'No Musclog Cloud account found',
      body: 'There is no Musclog Cloud account for this sign-in, so nothing was deleted. If you used another way to sign in, start again with that one.',
    },
    nothingDeleted: {
      title: 'Nothing was deleted',
      body: 'Your Musclog Cloud account is unchanged. You can close this page.',
    },
    accountDeleted: {
      title: 'Your account was deleted',
      body: 'Your Musclog Cloud account and the copy of your data are gone from the server. You can close this page.',
    },
  },
};

const ES: PageCopy = {
  signInTitle: 'Inicia sesión en Musclog Cloud',
  signInBody:
    'Esto solo sirve para reconocerte. Musclog no te pide tu nombre ni tu correo electrónico.',
  signInForAssistant: 'Para conectar {assistant}, inicia sesión igual que en la app de Musclog.',
  continueWith: 'Continuar con {provider}',
  connectTitle: 'Conectar {assistant} a Musclog',
  connectBody:
    'Elige lo que {assistant} puede usar. Son datos sobre tu salud, y lo que lea pasa a regirse por su propia política de privacidad, no por la nuestra.',
  scopes: {
    food: {
      name: 'Alimentos',
      detail:
        'Lee tu diario de alimentos, tus alimentos y tus objetivos. Añade, cambia y borra registros.',
    },
    body: { name: 'Peso corporal', detail: 'Lee tus pesajes. Añade, cambia y borra.' },
    workouts: {
      name: 'Entrenamientos',
      detail: 'Lee tus entrenamientos terminados. No puede cambiarlos.',
    },
  },
  chooseOne: 'Elige al menos uno para conectar.',
  onThisComputer:
    'Esto conecta un programa de este ordenador. Continúa solo si acabas de iniciarlo tú.',
  connect: 'Conectar',
  cancel: 'Cancelar',
  afterwards:
    'Volverás a {host}. Puedes desconectarlo en cualquier momento en Musclog, en Ajustes → Musclog Cloud.',
  deleteTitle: 'Eliminar tu cuenta de Musclog Cloud',
  signInToDelete:
    'Inicia sesión igual que en la app de Musclog. No se borra nada hasta que lo confirmes en la página siguiente.',
  deleteBody:
    'La copia de tus datos en el servidor y tu cuenta se borran ahora, y se desconectan todos los teléfonos y asistentes. Tus teléfonos conservan todo lo que tienen. No se puede deshacer. Esto no cancela Musclog Iron: eso se hace en tu cuenta de App Store o Google Play.',
  deleteConfirm: 'Eliminar mi cuenta',
  connectPhoneTitle: '¿Conectar {phone} a Musclog Cloud?',
  connectPhoneBody:
    'Recibirá todo lo que hayas sincronizado. Continúa solo si acabas de iniciar esto tú en la app Musclog.',
  connectPhoneButton: 'Conectar este teléfono',
  returnTitle: 'Volver a Musclog',
  returnBody: 'Toca el botón para terminar en la app.',
  returnButton: 'Abrir Musclog',
  confirmSignInFirst:
    'Primero confirma que eres tú: inicia sesión con un método que tu cuenta ya tenga.',
  addSignInNow: 'Ahora inicia sesión con la cuenta que quieres añadir.',
  notices: {
    expired: {
      title: 'Esta página ha caducado',
      body: 'Ciérrala y empieza de nuevo desde Musclog o desde tu asistente.',
    },
    unknownAssistant: {
      title: 'Esta app no puede conectarse',
      body: 'Musclog Cloud funciona con ChatGPT, Claude y programas de tu ordenador. Si llegaste desde uno de ellos, empieza de nuevo allí.',
    },
    cloudOff: {
      title: 'No se ha encontrado ninguna cuenta de Musclog Cloud',
      body: 'Actívala primero en la app de Musclog, en Ajustes → Musclog Cloud. Luego vuelve a conectar e inicia sesión igual que en la app.',
    },
    subscriptionEnded: {
      title: 'Musclog Iron ha terminado',
      body: 'Musclog Cloud forma parte de Musclog Iron. Renuévalo en la app de Musclog y vuelve a conectar.',
    },
    unavailable: { title: 'No ha funcionado', body: 'Inténtalo de nuevo dentro de unos minutos.' },
    nothingToDelete: {
      title: 'No hay ninguna cuenta de Musclog Cloud',
      body: 'No existe una cuenta de Musclog Cloud con este inicio de sesión, así que no se ha borrado nada. Si usaste otra forma de iniciar sesión, empieza de nuevo con esa.',
    },
    nothingDeleted: {
      title: 'No se ha borrado nada',
      body: 'Tu cuenta de Musclog Cloud sigue igual. Puedes cerrar esta página.',
    },
    accountDeleted: {
      title: 'Tu cuenta se ha eliminado',
      body: 'Tu cuenta de Musclog Cloud y la copia de tus datos ya no están en el servidor. Puedes cerrar esta página.',
    },
  },
};

const NL: PageCopy = {
  signInTitle: 'Log in op Musclog Cloud',
  signInBody:
    'Dit wordt alleen gebruikt om je te herkennen. Musclog vraagt niet naar je naam of e-mailadres.',
  signInForAssistant:
    'Om {assistant} te koppelen, log je op dezelfde manier in als in de Musclog-app.',
  continueWith: 'Doorgaan met {provider}',
  connectTitle: '{assistant} koppelen aan Musclog',
  connectBody:
    'Kies wat {assistant} mag gebruiken. Dit zijn gezondheidsgegevens, en wat het leest valt daarna onder het eigen privacybeleid, niet onder dat van ons.',
  scopes: {
    food: {
      name: 'Voeding',
      detail:
        'Je voedingsdagboek, voedingsmiddelen en doelen lezen. Items toevoegen, wijzigen en verwijderen.',
    },
    body: {
      name: 'Lichaamsgewicht',
      detail: 'Je wegingen lezen. Wegingen toevoegen, wijzigen en verwijderen.',
    },
    workouts: {
      name: 'Workouts',
      detail: 'Je afgeronde workouts lezen, zonder ze te kunnen wijzigen.',
    },
  },
  chooseOne: 'Kies er minstens één om te koppelen.',
  onThisComputer:
    'Dit koppelt een programma op deze computer. Ga alleen door als je het net zelf hebt gestart.',
  connect: 'Koppelen',
  cancel: 'Annuleren',
  afterwards:
    'Je gaat terug naar {host}. Je kunt de koppeling altijd verbreken in Musclog, onder Instellingen → Musclog Cloud.',
  deleteTitle: 'Je Musclog Cloud-account verwijderen',
  signInToDelete:
    'Log op dezelfde manier in als in de Musclog-app. Er wordt niets verwijderd totdat je dat op de volgende pagina bevestigt.',
  deleteBody:
    'De kopie van je gegevens op de server en je account worden nu verwijderd, en elke telefoon en elke assistent wordt losgekoppeld. Je telefoons houden alles wat ze hebben. Dit kan niet ongedaan worden gemaakt. Musclog Iron wordt hiermee niet opgezegd: dat doe je in je account van de App Store of Google Play.',
  deleteConfirm: 'Mijn account verwijderen',
  connectPhoneTitle: '{phone} koppelen aan Musclog Cloud?',
  connectPhoneBody:
    'Het krijgt alles wat je hebt gesynchroniseerd. Ga alleen door als je dit net zelf in de Musclog-app bent gestart.',
  connectPhoneButton: 'Deze telefoon koppelen',
  returnTitle: 'Terug naar Musclog',
  returnBody: 'Tik op de knop om in de app af te ronden.',
  returnButton: 'Musclog openen',
  confirmSignInFirst:
    'Bevestig eerst dat jij het bent: log in met een methode die je account al heeft.',
  addSignInNow: 'Log nu in met het account dat je wilt toevoegen.',
  notices: {
    expired: {
      title: 'Deze pagina is verlopen',
      body: 'Sluit hem en begin opnieuw vanuit Musclog of vanuit je assistent.',
    },
    unknownAssistant: {
      title: 'Deze app kan niet koppelen',
      body: 'Musclog Cloud werkt met ChatGPT, Claude en programma’s op je eigen computer. Kom je van een van die, begin dan opnieuw vanaf daar.',
    },
    cloudOff: {
      title: 'Geen Musclog Cloud-account gevonden',
      body: 'Zet het eerst aan in de Musclog-app, onder Instellingen → Musclog Cloud. Koppel daarna opnieuw en log in zoals in de app.',
    },
    subscriptionEnded: {
      title: 'Musclog Iron is beëindigd',
      body: 'Musclog Cloud hoort bij Musclog Iron. Verleng het in de Musclog-app en koppel opnieuw.',
    },
    unavailable: {
      title: 'Dat is niet gelukt',
      body: 'Probeer het over een paar minuten opnieuw.',
    },
    nothingToDelete: {
      title: 'Geen Musclog Cloud-account gevonden',
      body: 'Bij deze aanmelding hoort geen Musclog Cloud-account, dus er is niets verwijderd. Logde je op een andere manier in, begin dan opnieuw met die manier.',
    },
    nothingDeleted: {
      title: 'Er is niets verwijderd',
      body: 'Je Musclog Cloud-account is niet veranderd. Je kunt deze pagina sluiten.',
    },
    accountDeleted: {
      title: 'Je account is verwijderd',
      body: 'Je Musclog Cloud-account en de kopie van je gegevens staan niet meer op de server. Je kunt deze pagina sluiten.',
    },
  },
};

const PT: PageCopy = {
  signInTitle: 'Entre no Musclog Cloud',
  signInBody: 'Isso serve apenas para reconhecer você. O Musclog não pede seu nome nem seu e-mail.',
  signInForAssistant: 'Para conectar o {assistant}, entre do mesmo jeito que no app Musclog.',
  continueWith: 'Continuar com {provider}',
  connectTitle: 'Conectar o {assistant} ao Musclog',
  connectBody:
    'Escolha o que o {assistant} pode usar. São dados sobre a sua saúde, e o que ele ler passa a seguir a política de privacidade dele, não a nossa.',
  scopes: {
    food: {
      name: 'Alimentos',
      detail: 'Lê seu diário, seus alimentos e suas metas. Adiciona, altera e apaga registros.',
    },
    body: { name: 'Peso corporal', detail: 'Lê suas pesagens. Adiciona, altera e apaga.' },
    workouts: { name: 'Treinos', detail: 'Lê seus treinos concluídos. Não pode alterá-los.' },
  },
  chooseOne: 'Escolha pelo menos um para conectar.',
  onThisComputer:
    'Isto conecta um programa deste computador. Continue só se foi você quem acabou de iniciá-lo.',
  connect: 'Conectar',
  cancel: 'Cancelar',
  afterwards:
    'Você volta para {host}. Pode desconectar a qualquer momento no Musclog, em Configurações → Musclog Cloud.',
  deleteTitle: 'Excluir sua conta do Musclog Cloud',
  signInToDelete:
    'Entre do mesmo jeito que no app Musclog. Nada é apagado até você confirmar na próxima página.',
  deleteBody:
    'A cópia dos seus dados no servidor e a sua conta são apagadas agora, e todos os celulares e assistentes são desconectados. Seus celulares mantêm tudo o que têm. Isso não pode ser desfeito. Isso não cancela o Musclog Iron: faça isso na sua conta da App Store ou do Google Play.',
  deleteConfirm: 'Excluir minha conta',
  connectPhoneTitle: 'Conectar {phone} ao Musclog Cloud?',
  connectPhoneBody:
    'Ele recebe tudo o que você sincronizou. Continue apenas se você acabou de iniciar isso no app Musclog.',
  connectPhoneButton: 'Conectar este telefone',
  returnTitle: 'Voltar ao Musclog',
  returnBody: 'Toque no botão para concluir no app.',
  returnButton: 'Abrir o Musclog',
  confirmSignInFirst: 'Primeiro confirme que é você: entre com um método que sua conta já tem.',
  addSignInNow: 'Agora entre com a conta que você quer adicionar.',
  notices: {
    expired: {
      title: 'Esta página expirou',
      body: 'Feche-a e comece de novo pelo Musclog ou pelo seu assistente.',
    },
    unknownAssistant: {
      title: 'Este app não consegue conectar',
      body: 'O Musclog Cloud funciona com o ChatGPT, o Claude e programas no seu computador. Se você veio de um deles, comece de novo por lá.',
    },
    cloudOff: {
      title: 'Nenhuma conta do Musclog Cloud encontrada',
      body: 'Ative primeiro no app Musclog, em Configurações → Musclog Cloud. Depois conecte de novo e entre do mesmo jeito que no app.',
    },
    subscriptionEnded: {
      title: 'O Musclog Iron terminou',
      body: 'O Musclog Cloud faz parte do Musclog Iron. Renove no app Musclog e conecte de novo.',
    },
    unavailable: { title: 'Não deu certo', body: 'Tente de novo daqui a alguns minutos.' },
    nothingToDelete: {
      title: 'Nenhuma conta do Musclog Cloud encontrada',
      body: 'Não existe uma conta do Musclog Cloud com este login, então nada foi apagado. Se você usou outra forma de entrar, comece de novo com ela.',
    },
    nothingDeleted: {
      title: 'Nada foi apagado',
      body: 'Sua conta do Musclog Cloud continua igual. Você pode fechar esta página.',
    },
    accountDeleted: {
      title: 'Sua conta foi excluída',
      body: 'Sua conta do Musclog Cloud e a cópia dos seus dados não estão mais no servidor. Você pode fechar esta página.',
    },
  },
};

const RU: PageCopy = {
  signInTitle: 'Вход в Musclog Cloud',
  signInBody:
    'Вход нужен только для того, чтобы узнать вас. Musclog не запрашивает ваше имя или адрес электронной почты.',
  signInForAssistant: 'Чтобы подключить {assistant}, войдите так же, как в приложении Musclog.',
  continueWith: 'Продолжить с {provider}',
  connectTitle: 'Подключить {assistant} к Musclog',
  connectBody:
    'Выберите, что {assistant} может использовать. Это данные о вашем здоровье, и то, что он прочитает, дальше обрабатывается по его собственной политике конфиденциальности, а не по нашей.',
  scopes: {
    food: {
      name: 'Питание',
      detail: 'Читает ваш дневник питания, продукты и цели. Добавляет, меняет и удаляет записи.',
    },
    body: { name: 'Вес тела', detail: 'Читает ваши взвешивания. Добавляет, меняет и удаляет их.' },
    workouts: {
      name: 'Тренировки',
      detail: 'Читает ваши завершённые тренировки. Изменить их не может.',
    },
  },
  chooseOne: 'Выберите хотя бы одно, чтобы подключить.',
  onThisComputer:
    'Это подключает программу на этом компьютере. Продолжайте, только если вы сами только что её запустили.',
  connect: 'Подключить',
  cancel: 'Отмена',
  afterwards:
    'Вы вернётесь на {host}. Отключить его можно в любой момент в Musclog: Настройки → Musclog Cloud.',
  deleteTitle: 'Удаление аккаунта Musclog Cloud',
  signInToDelete:
    'Войдите так же, как в приложении Musclog. Ничего не удалится, пока вы не подтвердите это на следующей странице.',
  deleteBody:
    'Копия ваших данных на сервере и ваш аккаунт будут удалены сейчас, а все телефоны и ассистенты отключатся. Телефоны сохранят всё, что у них есть. Это нельзя отменить. Подписка Musclog Iron при этом не отменяется: это делается в аккаунте App Store или Google Play.',
  deleteConfirm: 'Удалить мой аккаунт',
  connectPhoneTitle: 'Подключить {phone} к Musclog Cloud?',
  connectPhoneBody:
    'Он получит всё, что вы синхронизировали. Продолжайте, только если вы сами только что начали это в приложении Musclog.',
  connectPhoneButton: 'Подключить этот телефон',
  returnTitle: 'Назад в Musclog',
  returnBody: 'Нажмите кнопку, чтобы завершить в приложении.',
  returnButton: 'Открыть Musclog',
  confirmSignInFirst:
    'Сначала подтвердите, что это вы: войдите способом, который уже есть у вашего аккаунта.',
  addSignInNow: 'Теперь войдите в аккаунт, который хотите добавить.',
  notices: {
    expired: {
      title: 'Эта страница больше не действует',
      body: 'Закройте её и начните заново из Musclog или из вашего ассистента.',
    },
    unknownAssistant: {
      title: 'Это приложение не может подключиться',
      body: 'Musclog Cloud работает с ChatGPT, Claude и программами на вашем компьютере. Если вы пришли из одного из них, начните заново там.',
    },
    cloudOff: {
      title: 'Аккаунт Musclog Cloud не найден',
      body: 'Сначала включите его в приложении Musclog: Настройки → Musclog Cloud. Затем подключитесь снова и войдите так же, как в приложении.',
    },
    subscriptionEnded: {
      title: 'Подписка Musclog Iron закончилась',
      body: 'Musclog Cloud входит в Musclog Iron. Продлите подписку в приложении Musclog и подключитесь снова.',
    },
    unavailable: { title: 'Не получилось', body: 'Попробуйте снова через несколько минут.' },
    nothingToDelete: {
      title: 'Аккаунт Musclog Cloud не найден',
      body: 'Для этого входа нет аккаунта Musclog Cloud, поэтому ничего не удалено. Если вы входили другим способом, начните заново с ним.',
    },
    nothingDeleted: {
      title: 'Ничего не удалено',
      body: 'Ваш аккаунт Musclog Cloud не изменился. Эту страницу можно закрыть.',
    },
    accountDeleted: {
      title: 'Аккаунт удалён',
      body: 'Вашего аккаунта Musclog Cloud и копии данных больше нет на сервере. Эту страницу можно закрыть.',
    },
  },
};

const DE: PageCopy = {
  signInTitle: 'Bei Musclog Cloud anmelden',
  signInBody:
    'Die Anmeldung dient nur dazu, dich wiederzuerkennen. Musclog fragt weder nach deinem Namen noch nach deiner E-Mail-Adresse.',
  signInForAssistant: 'Um {assistant} zu verbinden, melde dich so an wie in der Musclog-App.',
  continueWith: 'Mit {provider} fortfahren',
  connectTitle: '{assistant} mit Musclog verbinden',
  connectBody:
    'Wähle, was {assistant} nutzen darf. Das sind Gesundheitsdaten, und was es liest, unterliegt danach seiner eigenen Datenschutzerklärung, nicht unserer.',
  scopes: {
    food: {
      name: 'Essen',
      detail:
        'Liest dein Ernährungstagebuch, deine Lebensmittel und Ziele. Fügt Einträge hinzu, ändert und löscht sie.',
    },
    body: {
      name: 'Körpergewicht',
      detail: 'Liest deine Gewichtseinträge. Fügt welche hinzu, ändert und löscht sie.',
    },
    workouts: {
      name: 'Trainings',
      detail: 'Liest deine abgeschlossenen Trainings. Es kann sie nicht ändern.',
    },
  },
  chooseOne: 'Wähle mindestens eins zum Verbinden aus.',
  onThisComputer:
    'Das verbindet ein Programm auf diesem Computer. Mach nur weiter, wenn du es gerade selbst gestartet hast.',
  connect: 'Verbinden',
  cancel: 'Abbrechen',
  afterwards:
    'Du kehrst zu {host} zurück. Du kannst die Verbindung jederzeit in Musclog unter Einstellungen → Musclog Cloud trennen.',
  deleteTitle: 'Dein Konto bei Musclog Cloud löschen',
  signInToDelete:
    'Melde dich genauso an wie in der Musclog-App. Es wird nichts gelöscht, bis du es auf der nächsten Seite bestätigst.',
  deleteBody:
    'Die Kopie deiner Daten auf dem Server und dein Konto werden jetzt gelöscht, und jedes Telefon und jeder Assistent wird getrennt. Deine Telefone behalten alles, was sie haben. Das lässt sich nicht rückgängig machen. Musclog Iron wird dadurch nicht gekündigt: Das machst du in deinem Konto bei App Store oder Google Play.',
  deleteConfirm: 'Mein Konto löschen',
  connectPhoneTitle: '{phone} mit Musclog Cloud verbinden?',
  connectPhoneBody:
    'Es erhält alles, was du synchronisiert hast. Fahre nur fort, wenn du das gerade selbst in der Musclog-App gestartet hast.',
  connectPhoneButton: 'Dieses Telefon verbinden',
  returnTitle: 'Zurück zu Musclog',
  returnBody: 'Tippe auf die Schaltfläche, um in der App abzuschließen.',
  returnButton: 'Musclog öffnen',
  confirmSignInFirst:
    'Bestätige zuerst, dass du es bist: Melde dich mit einer Methode an, die dein Konto schon hat.',
  addSignInNow: 'Melde dich jetzt mit dem Konto an, das du hinzufügen möchtest.',
  notices: {
    expired: {
      title: 'Diese Seite ist abgelaufen',
      body: 'Schließ sie und fang in Musclog oder bei deinem Assistenten noch einmal an.',
    },
    unknownAssistant: {
      title: 'Diese App kann sich nicht verbinden',
      body: 'Musclog Cloud funktioniert mit ChatGPT, Claude und Programmen auf deinem eigenen Computer. Wenn du von einem dieser Dienste kommst, fang dort noch einmal an.',
    },
    cloudOff: {
      title: 'Kein Musclog-Cloud-Konto gefunden',
      body: 'Schalte es zuerst in der Musclog-App unter Einstellungen → Musclog Cloud ein. Verbinde dich dann erneut und melde dich so an wie in der App.',
    },
    subscriptionEnded: {
      title: 'Musclog Iron ist beendet',
      body: 'Musclog Cloud gehört zu Musclog Iron. Verlängere es in der Musclog-App und verbinde dich erneut.',
    },
    unavailable: {
      title: 'Das hat nicht funktioniert',
      body: 'Versuch es in ein paar Minuten noch einmal.',
    },
    nothingToDelete: {
      title: 'Kein Konto bei Musclog Cloud gefunden',
      body: 'Zu dieser Anmeldung gibt es kein Konto bei Musclog Cloud, es wurde also nichts gelöscht. Wenn du dich anders angemeldet hast, beginne damit noch einmal.',
    },
    nothingDeleted: {
      title: 'Es wurde nichts gelöscht',
      body: 'Dein Konto bei Musclog Cloud ist unverändert. Du kannst diese Seite schließen.',
    },
    accountDeleted: {
      title: 'Dein Konto wurde gelöscht',
      body: 'Dein Konto bei Musclog Cloud und die Kopie deiner Daten sind nicht mehr auf dem Server. Du kannst diese Seite schließen.',
    },
  },
};

const FR: PageCopy = {
  signInTitle: 'Connecte-toi à Musclog Cloud',
  signInBody:
    'Cette connexion sert uniquement à te reconnaître. Musclog ne demande ni ton nom ni ton adresse e-mail.',
  signInForAssistant: 'Pour connecter {assistant}, connecte-toi comme dans l’app Musclog.',
  continueWith: 'Continuer avec {provider}',
  connectTitle: 'Connecter {assistant} à Musclog',
  connectBody:
    'Choisis ce que {assistant} peut utiliser. Ce sont des données sur ta santé, et ce qu’il lit est ensuite soumis à sa propre politique de confidentialité, pas à la nôtre.',
  scopes: {
    food: {
      name: 'Alimentation',
      detail:
        'Lit ton journal alimentaire, tes aliments et tes objectifs. Ajoute, modifie et supprime des entrées.',
    },
    body: {
      name: 'Poids corporel',
      detail: 'Lit tes pesées. En ajoute, en modifie et en supprime.',
    },
    workouts: {
      name: 'Séances',
      detail: 'Lit tes séances terminées. Il ne peut pas les modifier.',
    },
  },
  chooseOne: 'Choisis au moins une option à connecter.',
  onThisComputer:
    'Cela connecte un programme de cet ordinateur. Continue seulement si tu viens de le lancer toi-même.',
  connect: 'Connecter',
  cancel: 'Annuler',
  afterwards:
    'Tu retournes sur {host}. Tu peux le déconnecter à tout moment dans Musclog, sous Réglages → Musclog Cloud.',
  deleteTitle: 'Supprimer ton compte Musclog Cloud',
  signInToDelete:
    'Connecte-toi de la même façon que dans l’app Musclog. Rien n’est supprimé avant ta confirmation à la page suivante.',
  deleteBody:
    'La copie de tes données sur le serveur et ton compte sont supprimés maintenant, et chaque téléphone et assistant est déconnecté. Tes téléphones gardent tout ce qu’ils contiennent. Cette action est irréversible. Elle ne résilie pas Musclog Iron : cela se fait dans ton compte App Store ou Google Play.',
  deleteConfirm: 'Supprimer mon compte',
  connectPhoneTitle: 'Connecter {phone} à Musclog Cloud ?',
  connectPhoneBody:
    'Il reçoit tout ce que tu as synchronisé. Continue seulement si tu viens de lancer ceci toi-même dans l’application Musclog.',
  connectPhoneButton: 'Connecter ce téléphone',
  returnTitle: 'Retour à Musclog',
  returnBody: 'Touche le bouton pour terminer dans l’application.',
  returnButton: 'Ouvrir Musclog',
  confirmSignInFirst:
    'Confirme d’abord que c’est toi : connecte-toi avec une méthode que ton compte possède déjà.',
  addSignInNow: 'Connecte-toi maintenant avec le compte que tu veux ajouter.',
  notices: {
    expired: {
      title: 'Cette page a expiré',
      body: 'Ferme-la et recommence depuis Musclog ou depuis ton assistant.',
    },
    unknownAssistant: {
      title: 'Cette app ne peut pas se connecter',
      body: 'Musclog Cloud fonctionne avec ChatGPT, Claude et les programmes de ton ordinateur. Si tu viens de l’un d’eux, recommence depuis là.',
    },
    cloudOff: {
      title: 'Aucun compte Musclog Cloud trouvé',
      body: 'Active-le d’abord dans l’app Musclog, sous Réglages → Musclog Cloud. Relance ensuite la connexion et identifie-toi comme dans l’app.',
    },
    subscriptionEnded: {
      title: 'Musclog Iron s’est terminé',
      body: 'Musclog Cloud fait partie de Musclog Iron. Renouvelle-le dans l’app Musclog, puis relance la connexion.',
    },
    unavailable: { title: 'Ça n’a pas fonctionné', body: 'Réessaie dans quelques minutes.' },
    nothingToDelete: {
      title: 'Aucun compte Musclog Cloud trouvé',
      body: 'Il n’y a pas de compte Musclog Cloud pour cette connexion, donc rien n’a été supprimé. Si tu t’es connecté autrement, recommence de cette façon.',
    },
    nothingDeleted: {
      title: 'Rien n’a été supprimé',
      body: 'Ton compte Musclog Cloud n’a pas changé. Tu peux fermer cette page.',
    },
    accountDeleted: {
      title: 'Ton compte a été supprimé',
      body: 'Ton compte Musclog Cloud et la copie de tes données ne sont plus sur le serveur. Tu peux fermer cette page.',
    },
  },
};

const IT: PageCopy = {
  signInTitle: 'Accedi a Musclog Cloud',
  signInBody:
    'Serve solo a riconoscerti. Musclog non chiede il tuo nome né il tuo indirizzo email.',
  signInForAssistant: 'Per collegare {assistant}, accedi come nell’app Musclog.',
  continueWith: 'Continua con {provider}',
  connectTitle: 'Collega {assistant} a Musclog',
  connectBody:
    'Scegli cosa può usare {assistant}. Sono dati sulla tua salute, e ciò che legge è poi gestito dalla sua informativa sulla privacy, non dalla nostra.',
  scopes: {
    food: {
      name: 'Alimenti',
      detail:
        'Legge il tuo diario alimentare, gli alimenti e gli obiettivi. Aggiunge, modifica ed elimina voci.',
    },
    body: { name: 'Peso corporeo', detail: 'Legge le tue pesate. Aggiunge, modifica ed elimina.' },
    workouts: {
      name: 'Allenamenti',
      detail: 'Legge i tuoi allenamenti completati. Non può modificarli.',
    },
  },
  chooseOne: 'Scegline almeno uno da collegare.',
  onThisComputer:
    'Questo collega un programma su questo computer. Continua solo se l’hai appena avviato tu.',
  connect: 'Collega',
  cancel: 'Annulla',
  afterwards:
    'Tornerai su {host}. Puoi scollegarlo in qualsiasi momento in Musclog, in Impostazioni → Musclog Cloud.',
  deleteTitle: 'Elimina il tuo account Musclog Cloud',
  signInToDelete:
    'Accedi come fai nell’app Musclog. Non viene eliminato nulla finché non confermi nella pagina successiva.',
  deleteBody:
    'La copia dei tuoi dati sul server e il tuo account vengono eliminati ora, e ogni telefono e assistente viene scollegato. I tuoi telefoni conservano tutto ciò che hanno. Non si può annullare. Musclog Iron non viene disdetto: si fa dal tuo account App Store o Google Play.',
  deleteConfirm: 'Elimina il mio account',
  connectPhoneTitle: 'Collegare {phone} a Musclog Cloud?',
  connectPhoneBody:
    'Riceverà tutto ciò che hai sincronizzato. Continua solo se hai appena avviato tu questa operazione nell’app Musclog.',
  connectPhoneButton: 'Collega questo telefono',
  returnTitle: 'Torna a Musclog',
  returnBody: 'Tocca il pulsante per finire nell’app.',
  returnButton: 'Apri Musclog',
  confirmSignInFirst: 'Prima conferma che sei tu: accedi con un metodo che il tuo account ha già.',
  addSignInNow: 'Ora accedi con l’account che vuoi aggiungere.',
  notices: {
    expired: {
      title: 'Questa pagina è scaduta',
      body: 'Chiudila e ricomincia da Musclog o dal tuo assistente.',
    },
    unknownAssistant: {
      title: 'Questa app non può collegarsi',
      body: 'Musclog Cloud funziona con ChatGPT, Claude e i programmi sul tuo computer. Se arrivi da uno di questi, ricomincia da lì.',
    },
    cloudOff: {
      title: 'Nessun account Musclog Cloud trovato',
      body: 'Attivalo prima nell’app Musclog, in Impostazioni → Musclog Cloud. Poi collegati di nuovo e accedi come nell’app.',
    },
    subscriptionEnded: {
      title: 'Musclog Iron è terminato',
      body: 'Musclog Cloud fa parte di Musclog Iron. Rinnovalo nell’app Musclog e collegati di nuovo.',
    },
    unavailable: { title: 'Non ha funzionato', body: 'Riprova tra qualche minuto.' },
    nothingToDelete: {
      title: 'Nessun account Musclog Cloud trovato',
      body: 'Non esiste un account Musclog Cloud per questo accesso, quindi non è stato eliminato nulla. Se hai usato un altro modo per accedere, ricomincia con quello.',
    },
    nothingDeleted: {
      title: 'Non è stato eliminato nulla',
      body: 'Il tuo account Musclog Cloud non è cambiato. Puoi chiudere questa pagina.',
    },
    accountDeleted: {
      title: 'Il tuo account è stato eliminato',
      body: 'Il tuo account Musclog Cloud e la copia dei tuoi dati non sono più sul server. Puoi chiudere questa pagina.',
    },
  },
};

const PL: PageCopy = {
  signInTitle: 'Zaloguj się do Musclog Cloud',
  signInBody: 'Logowanie służy tylko do rozpoznania Cię. Musclog nie pyta o imię ani adres e-mail.',
  signInForAssistant: 'Aby połączyć {assistant}, zaloguj się tak jak w aplikacji Musclog.',
  continueWith: 'Kontynuuj z {provider}',
  connectTitle: 'Połącz {assistant} z Musclog',
  connectBody:
    'Wybierz, z czego {assistant} może korzystać. To dane o Twoim zdrowiu, a to, co odczyta, podlega potem jego własnej polityce prywatności, nie naszej.',
  scopes: {
    food: {
      name: 'Jedzenie',
      detail: 'Odczytuje Twój dziennik posiłków, produkty i cele. Dodaje, zmienia i usuwa wpisy.',
    },
    body: { name: 'Masa ciała', detail: 'Odczytuje Twoje ważenia. Dodaje, zmienia i usuwa je.' },
    workouts: {
      name: 'Treningi',
      detail: 'Odczytuje Twoje ukończone treningi. Nie może ich zmieniać.',
    },
  },
  chooseOne: 'Wybierz co najmniej jedno, aby połączyć.',
  onThisComputer:
    'To łączy program na tym komputerze. Kontynuuj tylko, jeśli program został uruchomiony przez Ciebie przed chwilą.',
  connect: 'Połącz',
  cancel: 'Anuluj',
  afterwards:
    'Wrócisz na {host}. Możesz to rozłączyć w dowolnym momencie w Musclog, w Ustawieniach → Musclog Cloud.',
  deleteTitle: 'Usuń swoje konto Musclog Cloud',
  signInToDelete:
    'Zaloguj się tak samo jak w aplikacji Musclog. Nic nie zostanie usunięte, dopóki nie potwierdzisz tego na następnej stronie.',
  deleteBody:
    'Kopia Twoich danych na serwerze i Twoje konto zostaną usunięte teraz, a każdy telefon i asystent zostanie rozłączony. Telefony zachowają wszystko, co mają. Tej operacji nie można cofnąć. Nie anuluje to subskrypcji Musclog Iron: zrobisz to na koncie App Store lub Google Play.',
  deleteConfirm: 'Usuń moje konto',
  connectPhoneTitle: 'Połączyć {phone} z Musclog Cloud?',
  connectPhoneBody:
    'Otrzyma wszystko, co zostało zsynchronizowane. Kontynuuj tylko, jeśli samodzielnie zaczęto to przed chwilą w aplikacji Musclog.',
  connectPhoneButton: 'Połącz ten telefon',
  returnTitle: 'Wróć do Musclog',
  returnBody: 'Dotknij przycisku, aby dokończyć w aplikacji.',
  returnButton: 'Otwórz Musclog',
  confirmSignInFirst: 'Najpierw potwierdź, że to Ty: zaloguj się metodą, którą Twoje konto już ma.',
  addSignInNow: 'Teraz zaloguj się na konto, które chcesz dodać.',
  notices: {
    expired: {
      title: 'Ta strona wygasła',
      body: 'Zamknij ją i zacznij od nowa w Musclog albo w swoim asystencie.',
    },
    unknownAssistant: {
      title: 'Ta aplikacja nie może się połączyć',
      body: 'Musclog Cloud działa z ChatGPT, Claude i programami na Twoim komputerze. Jeśli połączenie zaczęło się w jednym z nich, zacznij od nowa właśnie tam.',
    },
    cloudOff: {
      title: 'Nie znaleziono konta Musclog Cloud',
      body: 'Włącz je najpierw w aplikacji Musclog, w Ustawieniach → Musclog Cloud. Potem połącz się ponownie i zaloguj tak samo jak w aplikacji.',
    },
    subscriptionEnded: {
      title: 'Subskrypcja Musclog Iron się zakończyła',
      body: 'Musclog Cloud jest częścią Musclog Iron. Odnów subskrypcję w aplikacji Musclog i połącz się ponownie.',
    },
    unavailable: { title: 'Nie udało się', body: 'Spróbuj ponownie za kilka minut.' },
    nothingToDelete: {
      title: 'Nie znaleziono konta Musclog Cloud',
      body: 'Do tego logowania nie ma konta Musclog Cloud, więc nic nie zostało usunięte. Jeśli logowano się w inny sposób, zacznij od nowa z jego użyciem.',
    },
    nothingDeleted: {
      title: 'Nic nie zostało usunięte',
      body: 'Twoje konto Musclog Cloud się nie zmieniło. Możesz zamknąć tę stronę.',
    },
    accountDeleted: {
      title: 'Konto zostało usunięte',
      body: 'Twojego konta Musclog Cloud i kopii danych nie ma już na serwerze. Możesz zamknąć tę stronę.',
    },
  },
};

const TR: PageCopy = {
  signInTitle: 'Musclog Cloud’a giriş yap',
  signInBody:
    'Bu yalnızca seni tanımak için kullanılır. Musclog adını ya da e-posta adresini istemez.',
  signInForAssistant:
    '{assistant} uygulamasını bağlamak için Musclog uygulamasındaki gibi giriş yap.',
  continueWith: '{provider} ile devam et',
  connectTitle: '{assistant} uygulamasını Musclog’a bağla',
  connectBody:
    '{assistant} uygulamasının neleri kullanabileceğini seç. Bunlar sağlığınla ilgili veriler ve okuduğu şey daha sonra bizim değil, kendi gizlilik politikasına göre işlenir.',
  scopes: {
    food: {
      name: 'Yiyecekler',
      detail: 'Yemek günlüğünü, yiyecekleri ve hedeflerini okur. Kayıt ekler, değiştirir ve siler.',
    },
    body: { name: 'Vücut ağırlığı', detail: 'Tartı kayıtlarını okur. Ekler, değiştirir ve siler.' },
    workouts: {
      name: 'Antrenmanlar',
      detail: 'Tamamlanmış antrenmanlarını okur. Bunları değiştiremez.',
    },
  },
  chooseOne: 'Bağlamak için en az birini seç.',
  onThisComputer:
    'Bu işlem, bu bilgisayardaki bir programı bağlar. Yalnızca programı az önce kendin başlattıysan devam et.',
  connect: 'Bağla',
  cancel: 'İptal',
  afterwards:
    'Bağlandıktan sonra {host} ekranına dönersin. Bağlantıyı istediğin zaman Musclog’da, Ayarlar → Musclog Cloud bölümünden kesebilirsin.',
  deleteTitle: 'Musclog Cloud hesabını sil',
  signInToDelete:
    'Musclog uygulamasındaki gibi giriş yap. Sonraki sayfada onaylayana kadar hiçbir şey silinmez.',
  deleteBody:
    'Verilerinin sunucudaki kopyası ve hesabın şimdi silinir, her telefon ve asistanın bağlantısı kesilir. Telefonların sahip oldukları her şeyi saklar. Bu işlem geri alınamaz. Bu, Musclog Iron aboneliğini iptal etmez: bunu App Store veya Google Play hesabından yaparsın.',
  deleteConfirm: 'Hesabımı sil',
  connectPhoneTitle: '{phone} Musclog Cloud’a bağlansın mı?',
  connectPhoneBody:
    'Eşitlediğin her şeyi alır. Yalnızca bunu az önce Musclog uygulamasında kendin başlattıysan devam et.',
  connectPhoneButton: 'Bu telefonu bağla',
  returnTitle: 'Musclog’a dön',
  returnBody: 'Uygulamada bitirmek için düğmeye dokun.',
  returnButton: 'Musclog’u aç',
  confirmSignInFirst: 'Önce sen olduğunu doğrula: hesabında zaten bulunan bir yöntemle giriş yap.',
  addSignInNow: 'Şimdi eklemek istediğin hesapla giriş yap.',
  notices: {
    expired: {
      title: 'Bu sayfanın süresi doldu',
      body: 'Sayfayı kapat ve Musclog’dan ya da asistanından yeniden başla.',
    },
    unknownAssistant: {
      title: 'Bu uygulama bağlanamaz',
      body: 'Musclog Cloud, ChatGPT, Claude ve kendi bilgisayarındaki programlarla çalışır. Bunlardan birinden geldiysen oradan yeniden başla.',
    },
    cloudOff: {
      title: 'Musclog Cloud hesabı bulunamadı',
      body: 'Önce Musclog uygulamasında, Ayarlar → Musclog Cloud bölümünden aç. Sonra yeniden bağlan ve uygulamadaki gibi giriş yap.',
    },
    subscriptionEnded: {
      title: 'Musclog Iron sona erdi',
      body: 'Musclog Cloud, Musclog Iron’ın bir parçasıdır. Musclog uygulamasında yenile ve yeniden bağlan.',
    },
    unavailable: { title: 'Olmadı', body: 'Birkaç dakika sonra yeniden dene.' },
    nothingToDelete: {
      title: 'Musclog Cloud hesabı bulunamadı',
      body: 'Bu girişe ait bir Musclog Cloud hesabı yok, bu yüzden hiçbir şey silinmedi. Başka bir yolla giriş yaptıysan onunla yeniden başla.',
    },
    nothingDeleted: {
      title: 'Hiçbir şey silinmedi',
      body: 'Musclog Cloud hesabın değişmedi. Bu sayfayı kapatabilirsin.',
    },
    accountDeleted: {
      title: 'Hesabın silindi',
      body: 'Musclog Cloud hesabın ve verilerinin kopyası artık sunucuda değil. Bu sayfayı kapatabilirsin.',
    },
  },
};

export const PAGE_COPY = {
  en: EN,
  es: ES,
  nl: NL,
  pt: PT,
  ru: RU,
  de: DE,
  fr: FR,
  it: IT,
  pl: PL,
  tr: TR,
};
export type PageLanguage = keyof typeof PAGE_COPY;

export function pageLanguage(requested: string | null | undefined): PageLanguage {
  const [language = ''] = (requested ?? '').toLowerCase().split('-');
  return language in PAGE_COPY ? (language as PageLanguage) : 'en';
}
