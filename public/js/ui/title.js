import { esc } from './format.js';
import { icon } from './icons.js';
import { skylineSvg } from './art/skyline.js';

/** Welcome screen: the city at dusk, the logo and NEW GAME. */
export function titleScreen(ctx, source) {
  const fromDb = source.source === 'mongodb';
  const badge = fromDb
    ? `<span class="source-badge db">${icon('check')} სამყარო ჩაიტვირთა MongoDB-დან</span>`
    : `<span class="source-badge demo" title="${esc(source.reason ?? '')}">${icon('alert')} DEMO რეჟიმი — ლოკალური მონაცემები. ${esc(source.reason ?? 'MongoDB მიუწვდომელია')}</span>`;
  return `
  <section class="title-screen">
    <div class="title-sky">${skylineSvg(ctx.world.businessTypes)}</div>
    <div class="title-card enter">
      <div class="logo">
        <span class="logo-coin">M0</span>
        <div>
          <h1>MARKET<span>ZERO</span></h1>
          <p>ბიზნეს ტაიკუნი · 50 000 ₾-დან იმპერიამდე</p>
        </div>
      </div>
      <form class="new-game" data-action="new-game">
        <label for="company-name">კომპანიის სახელი</label>
        <div class="new-game-row">
          <input id="company-name" name="company" maxlength="24" value="ჩემი კომპანია" autocomplete="off" />
          <button class="btn btn-gold btn-lg" type="submit">${icon('sparkle')} ახალი თამაში</button>
        </div>
      </form>
      <ol class="title-steps">
        <li>${icon('map')}<b>იყიდე ფართი</b><small>5 უბანი, 15 ლოტი</small></li>
        <li>${icon('store')}<b>აირჩიე ბიზნესი</b><small>შაურმა, კაფე, მარკეტი, საცხობი, ტანსაცმელი</small></li>
        <li>${icon('build')}<b>მოაწყვე</b><small>ავეჯი, ტექნიკა, დეკორი</small></li>
        <li>${icon('box')}<b>მარაგი და გუნდი</b><small>მომწოდებლები, თანამშრომლები</small></li>
        <li>${icon('swords')}<b>აჯობე კონკურენტებს</b><small>და გახსენი ფილიალები</small></li>
      </ol>
      <p class="no-save">${icon('info')} შენახვა არ არსებობს: ყოველი გვერდის განახლება იწყებს ახალ თამაშს 50 000 ₾-ით.</p>
      ${badge}
    </div>
  </section>`;
}
