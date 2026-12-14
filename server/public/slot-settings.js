const form = document.querySelector('#slot-settings');
const inputs = Array.from(form.querySelectorAll('[data-standard]'));
const multipliers = Array.from(form.querySelectorAll('[name^=mult_]'));
const bets = form.elements.bets;
const standard = document.querySelector('#standard-weights');
const statusText = document.querySelector('#slot-status');
const hint = statusText.textContent;
const percent = new Intl.NumberFormat('ja-JP', { style: 'percent', maximumFractionDigits: 3 });

function preview() {
  const valid = inputs.every((input) => input.validity.valid && /^\d+$/.test(input.value));
  const total = inputs.reduce((sum, input) => sum + input.valueAsNumber, 0);
  const changed = [...inputs, ...multipliers, bets].some((input) => input.value !== input.defaultValue);
  const option = document.querySelector('#project').selectedOptions[0];
  const bet = document.querySelector('#sample').valueAsNumber;
  const estimate = document.querySelector('#estimate');
  estimate.textContent = '入力を確認してください。';
  if (
    option &&
    valid &&
    total &&
    Number.isInteger(bet) &&
    bet > 0 &&
    bet <= 1000 &&
    multipliers.every((m) => m.validity.valid)
  ) {
    const win = Number(option.dataset.win) / 100;
    const share = Number(option.value);
    const triple = (1 - share / 100) * 0.4;
    let payout = 0,
      donation = 0;
    inputs.forEach((input, i) => {
      for (const [chance, divisor] of [
        [triple, 1],
        [1 - triple, 5],
      ]) {
        const probability = (win * chance * input.valueAsNumber) / total;
        const gross = Math.floor((bet * multipliers[i].valueAsNumber) / divisor);
        const net = Math.floor((gross * share) / 100);
        payout += net * probability;
        donation += (gross - net) * probability;
      }
    });
    estimate.textContent =
      '当選率 ' +
      percent.format(win) +
      '　平均還元 ' +
      payout.toFixed(2) +
      '枚　平均寄付 ' +
      donation.toFixed(2) +
      '枚（ボーナスを除く）';
  }
  document.querySelector('#weight-total').textContent = valid ? total.toLocaleString('ja-JP') : '—';
  for (const input of inputs) {
    const row = input.closest('tr');
    const share = valid && total ? input.valueAsNumber / total : 0;
    row.querySelector('output').textContent = valid && total ? percent.format(share) : '—';
    row.querySelector('progress').value = share * 100;
  }
  statusText.classList.toggle('error', !valid || !total);
  statusText.textContent = !valid
    ? hint
    : !total
      ? '少なくとも1つの重みを1以上にしてください。'
      : changed
        ? '未保存の変更があります。変更後の割合を確認してください。'
        : hint;
  form.querySelector('[type=submit]').disabled = !valid || !total || !changed;
}

standard.hidden = false;
standard.addEventListener('click', () => {
  for (const input of inputs) input.value = input.dataset.standard;
  preview();
});
form.addEventListener('input', preview);
form.addEventListener('reset', () => requestAnimationFrame(preview));
window.addEventListener('pageshow', preview);
preview();
