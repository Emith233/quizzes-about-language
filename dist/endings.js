const endingTitles = Object.freeze({ 'E-01': '我们的工作是语言', 'E-02': '工作结束', 'E-03': '我们的语言' });
const endingScreen = byId('ending-screen');
const endingReadingTime = 2000;
const greetingCaseIndex = CASES.findIndex((file) => file.greetingCard);
let endingTimer;
let leaveSecretEnding;

function showSecretEnding(onClose) {
  if (endingScreen.open) return false;
  leaveSecretEnding = onClose;
  desk.mindflowEndings = [...new Set([...(desk.mindflowEndings ?? []), 'E-03'])];
  saveDesk();
  GameAudio.setSecretEnding(true);
  openEndingScreen('E-03');
  return true;
}

function canReturnToGreeting() {
  return ['E-01', 'E-02'].includes(desk.ending) && !desk.endingPending && !desk.endingReplay;
}

function showEndingCheckpoint() {
  if (!desk.endingReplay) {
    rewindGreetingTask();
    if (desk.ending === 'E-02') desk.nostalgicMusic = true;
    saveDesk();
  }
  if (desk.ending === 'E-02') GameAudio.syncMusic();
  if (!mailboxOpen) authenticateMail(true);
  openWindow('mail');
  selectMailbox('work', 'work-' + greetingCaseIndex);
  byId('mail-status').textContent = '';
}

function rewindGreetingTask() {
  desk.endingReplay = true;
  const index = greetingCaseIndex;
  const source = 'work-' + index;
  const receiptIds = new Set(desk.outbox.filter((mail) => mail.index === index).map((mail) => 'receipt-' + mail.id));
  const receiptReadAt = desk.finalReceiptReadAt;
  delete desk.finalReceiptReadAt;
  desk.records[index] = { ...freshRecord(), revision: CASES[index].revision };
  desk.downloaded = desk.downloaded.filter((item) => item !== index);
  desk.outbox = desk.outbox.filter((mail) => mail.index !== index);
  desk.read = desk.read.filter((id) => id !== source && !receiptIds.has(id));
  delete desk.drafts[source];
  delete desk.localReports[index];
  if (composeSource === source) {
    composeSource = undefined;
    hideWindow(byId('compose-window'), false);
  }
  if (desk.active === index && !byId('editor-window').hidden) hideWindow(byId('editor-window'), false);
  const preview = byId('reference-window');
  if (preview.classList.contains('greeting-preview') && !preview.hidden) hideWindow(preview, false);
  window.dispatchEvent(new CustomEvent('game:rewind-greeting', { detail: receiptReadAt }));
  render();
  renderMail();
  scheduleMailDelivery();
}

function scheduleEnding() {
  if (!desk.endingPending || endingTimer !== undefined || document.hidden || shell.hidden || endingScreen.open) return;
  endingTimer = setTimeout(() => {
    endingTimer = undefined;
    if (!desk.endingPending || document.hidden || shell.hidden) return;
    openEndingScreen(desk.ending);
  }, endingReadingTime);
}

function openEndingScreen(id) {
  byId('ending-code').textContent = id;
  byId('ending-title').textContent = '「' + endingTitles[id] + '」';
  byId('ending-resume').textContent = id === 'E-03' ? '关闭时光机' : '回到贺卡任务开始前';
  endingScreen.showModal();
  NotificationSound.play('ending');
  Achievements.unlock(id, { sound: false });
}

function reachEnding(id) {
  if (desk.ending !== id || desk.endingReplay) {
    desk.mindflowEndings = [...new Set([...(desk.mindflowEndings ?? []), desk.ending, id].filter(Boolean))];
    desk.ending = id;
    desk.endingPending = true;
    delete desk.endingReplay;
    saveDesk();
  }
  scheduleEnding();
}

endingScreen.addEventListener('cancel', (event) => event.preventDefault());
byId('ending-resume').addEventListener('click', () => {
  if (leaveSecretEnding) {
    const closeTimeMachine = leaveSecretEnding;
    leaveSecretEnding = undefined;
    endingScreen.close();
    closeTimeMachine();
    GameAudio.setSecretEnding(false);
    scheduleEnding();
    return;
  }
  delete desk.endingPending;
  saveDesk();
  endingScreen.close();
  showEndingCheckpoint();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTimeout(endingTimer);
    endingTimer = undefined;
  } else {
    scheduleEnding();
  }
});
