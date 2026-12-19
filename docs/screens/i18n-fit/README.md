# i18n fit: contact sheet

Every menu, sheet, dialog and picker the no-overflow sweep (`tests/e2e/i18n-fit.spec.ts`) opens, in **中文 and Bahasa Melayu at 320 and 390px** (light), nested ones included, and the ones a page only shows after a step (the checkout confirmation by wallet and by card, the phone booking filters, the fee queue cancel). One image per menu for each audience: the account sheet, for example, is shown once, not on every page.

Regenerate: `FIT_SHOTS=1 pnpm exec playwright test tests/e2e/i18n-fit.spec.ts` (customer pass), then again with `AUTH_MOCK_ROLES=admin,owner` (staff), on a machine with a CJK font.

## 中文 · 320px

### Signed out

<p>
  <img src="out-zh-320-card-updated-%E8%AF%AD%E8%A8%80.png" width="200" alt="out-zh-320-card-updated-语言" title="out-zh-320-card-updated-语言">
  <img src="out-zh-320-landing-2026%E5%B9%B412%E6%9C%8819%E6%97%A5.png" width="200" alt="out-zh-320-landing-2026年12月19日" title="out-zh-320-landing-2026年12月19日">
</p>

### New user (no account yet)

<p>
  <img src="new-zh-320-register-%E6%89%93%E5%BC%80%E8%8F%9C%E5%8D%95.png" width="200" alt="new-zh-320-register-打开菜单" title="new-zh-320-register-打开菜单">
</p>

### Signed in (customer)

<p>
  <img src="in-zh-320-booking-detail-%E5%8F%96%E6%B6%88.png" width="200" alt="in-zh-320-booking-detail-取消" title="in-zh-320-booking-detail-取消">
  <img src="in-zh-320-booking-detail-%E5%BD%93%E6%82%A8%E5%89%8D%E9%9D%A2%E7%9A%84%E9%A2%84%E8%AE%A2%E5%AE%8C%E6%88%90%E6%88%96%E5%8F%96%E6%B6%88%E6%97%B6-%E6%82%A8%E7%9A%84%E6%8E%92%E9%98%9F%E4%BD%8D%E7%BD%AE%E4%BC%9A%E6%9B%B4%E6%96%B0-%E5%89%8D%E9%9D%A2%E7%9A%84%E8%BD%A6%E7%A5%A8.png" width="200" alt="in-zh-320-booking-detail-当您前面的预订完成或取消时-您的排队位置会更新-前面的车票" title="in-zh-320-booking-detail-当您前面的预订完成或取消时-您的排队位置会更新-前面的车票">
  <img src="in-zh-320-booking-detail-%E8%B4%A6%E6%88%B7.png" width="200" alt="in-zh-320-booking-detail-账户" title="in-zh-320-booking-detail-账户">
  <img src="in-zh-320-bookings-%E5%87%BA%E5%8F%91%E6%97%B6%E9%97%B4.png" width="200" alt="in-zh-320-bookings-出发时间" title="in-zh-320-bookings-出发时间">
  <img src="in-zh-320-bookings-%E6%8E%92%E5%BA%8F%E6%96%B9%E5%BC%8F.png" width="200" alt="in-zh-320-bookings-排序方式" title="in-zh-320-bookings-排序方式">
  <img src="in-zh-320-bookings-%E7%AC%AC-1-%E9%A1%B5-%E5%85%B1-2-%E9%A1%B5.png" width="200" alt="in-zh-320-bookings-第-1-页-共-2-页" title="in-zh-320-bookings-第-1-页-共-2-页">
  <img src="in-zh-320-bookings-%E9%80%80%E7%A5%A8.png" width="200" alt="in-zh-320-bookings-退票" title="in-zh-320-bookings-退票">
  <img src="in-zh-320-bookings-%E9%80%89%E6%8B%A9%E6%97%A5%E6%9C%9F.png" width="200" alt="in-zh-320-bookings-选择日期" title="in-zh-320-bookings-选择日期">
  <img src="in-zh-320-deposit-%E5%85%85%E5%80%BC%E9%87%91%E9%A2%9D.png" width="200" alt="in-zh-320-deposit-充值金额" title="in-zh-320-deposit-充值金额">
  <img src="in-zh-320-landing-in-2026%E5%B9%B412%E6%9C%8819%E6%97%A5.png" width="200" alt="in-zh-320-landing-in-2026年12月19日" title="in-zh-320-landing-in-2026年12月19日">
  <img src="in-zh-320-passengers-%E5%88%9B%E5%BB%BA%E4%B9%98%E5%AE%A2-%E6%8A%A4%E7%85%A7%E5%88%B0%E6%9C%9F%E6%97%A5.png" width="200" alt="in-zh-320-passengers-创建乘客-护照到期日" title="in-zh-320-passengers-创建乘客-护照到期日">
  <img src="in-zh-320-passengers-%E5%88%9B%E5%BB%BA%E4%B9%98%E5%AE%A2.png" width="200" alt="in-zh-320-passengers-创建乘客" title="in-zh-320-passengers-创建乘客">
  <img src="in-zh-320-passengers-%E5%88%A0%E9%99%A4-LIM-MEI-LING.png" width="200" alt="in-zh-320-passengers-删除-LIM-MEI-LING" title="in-zh-320-passengers-删除-LIM-MEI-LING">
  <img src="in-zh-320-passengers-%E5%88%A0%E9%99%A4-TAN-AH-KOW.png" width="200" alt="in-zh-320-passengers-删除-TAN-AH-KOW" title="in-zh-320-passengers-删除-TAN-AH-KOW">
  <img src="in-zh-320-passengers-%E7%BC%96%E8%BE%91-LIM-MEI-LING-2030%E5%B9%B41%E6%9C%882%E6%97%A5.png" width="200" alt="in-zh-320-passengers-编辑-LIM-MEI-LING-2030年1月2日" title="in-zh-320-passengers-编辑-LIM-MEI-LING-2030年1月2日">
  <img src="in-zh-320-passengers-%E7%BC%96%E8%BE%91-LIM-MEI-LING.png" width="200" alt="in-zh-320-passengers-编辑-LIM-MEI-LING" title="in-zh-320-passengers-编辑-LIM-MEI-LING">
  <img src="in-zh-320-passengers-%E7%BC%96%E8%BE%91-TAN-AH-KOW-2031%E5%B9%B48%E6%9C%8814%E6%97%A5.png" width="200" alt="in-zh-320-passengers-编辑-TAN-AH-KOW-2031年8月14日" title="in-zh-320-passengers-编辑-TAN-AH-KOW-2031年8月14日">
  <img src="in-zh-320-passengers-%E7%BC%96%E8%BE%91-TAN-AH-KOW.png" width="200" alt="in-zh-320-passengers-编辑-TAN-AH-KOW" title="in-zh-320-passengers-编辑-TAN-AH-KOW">
  <img src="in-zh-320-payment-methods-%E7%A7%BB%E9%99%A4%E9%93%B6%E8%A1%8C%E5%8D%A1.png" width="200" alt="in-zh-320-payment-methods-移除银行卡" title="in-zh-320-payment-methods-移除银行卡">
  <img src="in-zh-320-profile-%E6%AD%A4%E5%80%BC%E6%97%A0%E6%B3%95%E6%9B%B4%E6%94%B9-.png" width="200" alt="in-zh-320-profile-此值无法更改-" title="in-zh-320-profile-此值无法更改-">
  <img src="in-zh-320-profile-%E8%BF%99%E6%98%AF%E4%B8%8E%E6%82%A8%E7%9A%84%E7%99%BB%E5%BD%95%E6%96%B9%E5%BC%8F%E5%85%B3%E8%81%94%E7%9A%84.png" width="200" alt="in-zh-320-profile-这是与您的登录方式关联的" title="in-zh-320-profile-这是与您的登录方式关联的">
  <img src="in-zh-320-profile-%E8%BF%99%E6%98%AF%E7%94%B1%E6%82%A8%E7%9A%84-OAuth-%E6%8F%90%E4%BE%9B%E5%95%86%E8%87%AA%E5%8A%A8%E7%94%9F%E6%88%90%E7%9A%84.png" width="200" alt="in-zh-320-profile-这是由您的-OAuth-提供商自动生成的" title="in-zh-320-profile-这是由您的-OAuth-提供商自动生成的">
  <img src="in-zh-320-purchase-confirm-card.png" width="200" alt="in-zh-320-purchase-confirm-card" title="in-zh-320-purchase-confirm-card">
  <img src="in-zh-320-purchase-confirm-wallet.png" width="200" alt="in-zh-320-purchase-confirm-wallet" title="in-zh-320-purchase-confirm-wallet">
  <img src="in-zh-320-purchase-success-%E6%89%93%E5%BC%80%E8%8F%9C%E5%8D%95.png" width="200" alt="in-zh-320-purchase-success-打开菜单" title="in-zh-320-purchase-success-打开菜单">
  <img src="in-zh-320-purchase-%E5%A6%82%E6%88%90%E5%8A%9F%E4%B9%B0%E5%88%B0%E7%A5%A8-10-80-%E6%9F%A5%E7%9C%8B%E6%98%8E%E7%BB%86.png" width="200" alt="in-zh-320-purchase-如成功买到票-10-80-查看明细" title="in-zh-320-purchase-如成功买到票-10-80-查看明细">
  <img src="in-zh-320-purchase-%E6%8A%A4%E7%85%A7%E5%88%B0%E6%9C%9F%E6%97%A5.png" width="200" alt="in-zh-320-purchase-护照到期日" title="in-zh-320-purchase-护照到期日">
  <img src="in-zh-320-purchase-%E9%80%89%E6%8B%A9%E5%B7%B2%E4%BF%9D%E5%AD%98%E7%9A%84%E4%B9%98%E5%AE%A2.png" width="200" alt="in-zh-320-purchase-选择已保存的乘客" title="in-zh-320-purchase-选择已保存的乘客">
  <img src="in-zh-320-schedules-in--10-80-%E6%9F%A5%E7%9C%8B%E4%BB%B7%E6%A0%BC%E6%98%8E%E7%BB%86.png" width="200" alt="in-zh-320-schedules-in--10-80-查看价格明细" title="in-zh-320-schedules-in--10-80-查看价格明细">
  <img src="in-zh-320-schedules-in--12-00-%E6%9F%A5%E7%9C%8B%E4%BB%B7%E6%A0%BC%E6%98%8E%E7%BB%86.png" width="200" alt="in-zh-320-schedules-in--12-00-查看价格明细" title="in-zh-320-schedules-in--12-00-查看价格明细">
  <img src="in-zh-320-schedules-in--14-00-%E6%9F%A5%E7%9C%8B%E4%BB%B7%E6%A0%BC%E6%98%8E%E7%BB%86.png" width="200" alt="in-zh-320-schedules-in--14-00-查看价格明细" title="in-zh-320-schedules-in--14-00-查看价格明细">
  <img src="in-zh-320-schedules-in-%E5%87%BA%E8%A1%8C%E6%97%A5%E6%9C%9F-2026%E5%B9%B412%E6%9C%8822%E6%97%A5.png" width="200" alt="in-zh-320-schedules-in-出行日期-2026年12月22日" title="in-zh-320-schedules-in-出行日期-2026年12月22日">
  <img src="in-zh-320-transactions-%E4%BA%A4%E6%98%93%E7%B1%BB%E5%9E%8B.png" width="200" alt="in-zh-320-transactions-交易类型" title="in-zh-320-transactions-交易类型">
  <img src="in-zh-320-transactions-%E6%97%A5%E6%9C%9F%E8%8C%83%E5%9B%B4.png" width="200" alt="in-zh-320-transactions-日期范围" title="in-zh-320-transactions-日期范围">
  <img src="in-zh-320-withdrawals-%E5%8F%96%E6%B6%88%E6%8F%90%E6%AC%BE.png" width="200" alt="in-zh-320-withdrawals-取消提款" title="in-zh-320-withdrawals-取消提款">
  <img src="in-zh-320-withdrawals-%E7%8A%B6%E6%80%81.png" width="200" alt="in-zh-320-withdrawals-状态" title="in-zh-320-withdrawals-状态">
  <img src="in-zh-320-withdrawals-%E8%BF%9B%E8%A1%8C%E6%8F%90%E6%AC%BE.png" width="200" alt="in-zh-320-withdrawals-进行提款" title="in-zh-320-withdrawals-进行提款">
</p>

### Staff

<p>
  <img src="staff-zh-320-analysis-2026%E5%B9%B411%E6%9C%8819%E6%97%A5.png" width="200" alt="staff-zh-320-analysis-2026年11月19日" title="staff-zh-320-analysis-2026年11月19日">
  <img src="staff-zh-320-analysis-2026%E5%B9%B412%E6%9C%8819%E6%97%A5.png" width="200" alt="staff-zh-320-analysis-2026年12月19日" title="staff-zh-320-analysis-2026年12月19日">
  <img src="staff-zh-320-analysis-%E8%B4%A6%E6%88%B7.png" width="200" alt="staff-zh-320-analysis-账户" title="staff-zh-320-analysis-账户">
  <img src="staff-zh-320-bookings-other-%E5%87%BA%E5%8F%91%E6%97%B6%E9%97%B4.png" width="200" alt="staff-zh-320-bookings-other-出发时间" title="staff-zh-320-bookings-other-出发时间">
  <img src="staff-zh-320-bookings-other-%E5%8F%96%E6%B6%88.png" width="200" alt="staff-zh-320-bookings-other-取消" title="staff-zh-320-bookings-other-取消">
  <img src="staff-zh-320-bookings-other-%E5%AE%8C%E6%88%90%E9%A2%84%E8%AE%A2.png" width="200" alt="staff-zh-320-bookings-other-完成预订" title="staff-zh-320-bookings-other-完成预订">
  <img src="staff-zh-320-bookings-other-%E6%8E%92%E5%BA%8F%E6%96%B9%E5%BC%8F.png" width="200" alt="staff-zh-320-bookings-other-排序方式" title="staff-zh-320-bookings-other-排序方式">
  <img src="staff-zh-320-bookings-other-%E6%98%BE%E7%A4%BA-WONG-K-X-%E7%9A%84%E8%AF%A6%E6%83%85.png" width="200" alt="staff-zh-320-bookings-other-显示-WONG-K-X-的详情" title="staff-zh-320-bookings-other-显示-WONG-K-X-的详情">
  <img src="staff-zh-320-bookings-other-%E9%80%80%E7%A5%A8.png" width="200" alt="staff-zh-320-bookings-other-退票" title="staff-zh-320-bookings-other-退票">
  <img src="staff-zh-320-bookings-other-%E9%80%89%E6%8B%A9%E6%97%A5%E6%9C%9F.png" width="200" alt="staff-zh-320-bookings-other-选择日期" title="staff-zh-320-bookings-other-选择日期">
  <img src="staff-zh-320-costs-%E5%88%A0%E9%99%A4-Festive-promo.png" width="200" alt="staff-zh-320-costs-删除-Festive-promo" title="staff-zh-320-costs-删除-Festive-promo">
  <img src="staff-zh-320-costs-%E5%88%A0%E9%99%A4-Late-purchase.png" width="200" alt="staff-zh-320-costs-删除-Late-purchase" title="staff-zh-320-costs-删除-Late-purchase">
  <img src="staff-zh-320-costs-%E5%88%A0%E9%99%A4-Peak-weekend-surcharge.png" width="200" alt="staff-zh-320-costs-删除-Peak-weekend-surcharge" title="staff-zh-320-costs-删除-Peak-weekend-surcharge">
  <img src="staff-zh-320-costs-%E6%96%B0%E5%8A%A0%E5%9D%A1%E6%97%B6%E9%97%B4%E7%AA%97%E5%8F%A3%E5%BC%80%E5%A7%8B.png" width="200" alt="staff-zh-320-costs-新加坡时间窗口开始" title="staff-zh-320-costs-新加坡时间窗口开始">
  <img src="staff-zh-320-costs-%E6%96%B0%E5%8A%A0%E5%9D%A1%E6%97%B6%E9%97%B4%E7%AA%97%E5%8F%A3%E7%BB%93%E6%9D%9F.png" width="200" alt="staff-zh-320-costs-新加坡时间窗口结束" title="staff-zh-320-costs-新加坡时间窗口结束">
  <img src="staff-zh-320-costs-%E6%96%B0%E5%A2%9E%E6%94%BF%E7%AD%96.png" width="200" alt="staff-zh-320-costs-新增政策" title="staff-zh-320-costs-新增政策">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E5%87%BA%E5%8F%91%E6%97%B6%E9%97%B4.png" width="200" alt="staff-zh-320-costs-编辑-Festive-promo-出发时间" title="staff-zh-320-costs-编辑-Festive-promo-出发时间">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E5%87%BA%E8%A1%8C%E6%97%A5%E6%9C%9F-2026%E5%B9%B412%E6%9C%8825%E6%97%A5.png" width="200" alt="staff-zh-320-costs-编辑-Festive-promo-出行日期-2026年12月25日" title="staff-zh-320-costs-编辑-Festive-promo-出行日期-2026年12月25日">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E5%BC%80%E5%A7%8B-2026%E5%B9%B412%E6%9C%8819%E6%97%A5.png" width="200" alt="staff-zh-320-costs-编辑-Festive-promo-开始-2026年12月19日" title="staff-zh-320-costs-编辑-Festive-promo-开始-2026年12月19日">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E5%BC%80%E5%A7%8B.png" width="200" alt="staff-zh-320-costs-编辑-Festive-promo-开始" title="staff-zh-320-costs-编辑-Festive-promo-开始">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E7%BB%93%E6%9D%9F-2027%E5%B9%B41%E6%9C%8818%E6%97%A5.png" width="200" alt="staff-zh-320-costs-编辑-Festive-promo-结束-2027年1月18日" title="staff-zh-320-costs-编辑-Festive-promo-结束-2027年1月18日">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E7%BB%93%E6%9D%9F.png" width="200" alt="staff-zh-320-costs-编辑-Festive-promo-结束" title="staff-zh-320-costs-编辑-Festive-promo-结束">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Festive-promo.png" width="200" alt="staff-zh-320-costs-编辑-Festive-promo" title="staff-zh-320-costs-编辑-Festive-promo">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Late-purchase-%E6%8F%90%E5%89%8D%E6%97%B6%E9%95%BF.png" width="200" alt="staff-zh-320-costs-编辑-Late-purchase-提前时长" title="staff-zh-320-costs-编辑-Late-purchase-提前时长">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Late-purchase.png" width="200" alt="staff-zh-320-costs-编辑-Late-purchase" title="staff-zh-320-costs-编辑-Late-purchase">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Peak-weekend-surcharge-%E6%96%B9%E5%90%91.png" width="200" alt="staff-zh-320-costs-编辑-Peak-weekend-surcharge-方向" title="staff-zh-320-costs-编辑-Peak-weekend-surcharge-方向">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Peak-weekend-surcharge-%E6%98%9F%E6%9C%9F.png" width="200" alt="staff-zh-320-costs-编辑-Peak-weekend-surcharge-星期" title="staff-zh-320-costs-编辑-Peak-weekend-surcharge-星期">
  <img src="staff-zh-320-costs-%E7%BC%96%E8%BE%91-Peak-weekend-surcharge.png" width="200" alt="staff-zh-320-costs-编辑-Peak-weekend-surcharge" title="staff-zh-320-costs-编辑-Peak-weekend-surcharge">
  <img src="staff-zh-320-discounts-%E5%88%9B%E5%BB%BA%E6%8A%98%E6%89%A3.png" width="200" alt="staff-zh-320-discounts-创建折扣" title="staff-zh-320-discounts-创建折扣">
  <img src="staff-zh-320-discounts-%E5%88%A0%E9%99%A4-Early-bird.png" width="200" alt="staff-zh-320-discounts-删除-Early-bird" title="staff-zh-320-discounts-删除-Early-bird">
  <img src="staff-zh-320-discounts-%E5%88%A0%E9%99%A4-Staff-weekend.png" width="200" alt="staff-zh-320-discounts-删除-Staff-weekend" title="staff-zh-320-discounts-删除-Staff-weekend">
  <img src="staff-zh-320-discounts-%E5%8C%B9%E9%85%8D%E6%A8%A1%E5%BC%8F.png" width="200" alt="staff-zh-320-discounts-匹配模式" title="staff-zh-320-discounts-匹配模式">
  <img src="staff-zh-320-discounts-%E6%8A%98%E6%89%A3%E7%B1%BB%E5%9E%8B.png" width="200" alt="staff-zh-320-discounts-折扣类型" title="staff-zh-320-discounts-折扣类型">
  <img src="staff-zh-320-discounts-%E7%8A%B6%E6%80%81.png" width="200" alt="staff-zh-320-discounts-状态" title="staff-zh-320-discounts-状态">
  <img src="staff-zh-320-discounts-%E7%BC%96%E8%BE%91-Early-bird-%E5%87%BA%E5%8F%91%E6%97%B6%E9%97%B4.png" width="200" alt="staff-zh-320-discounts-编辑-Early-bird-出发时间" title="staff-zh-320-discounts-编辑-Early-bird-出发时间">
  <img src="staff-zh-320-discounts-%E7%BC%96%E8%BE%91-Early-bird-%E6%8F%90%E5%89%8D%E8%B4%AD%E4%B9%B0.png" width="200" alt="staff-zh-320-discounts-编辑-Early-bird-提前购买" title="staff-zh-320-discounts-编辑-Early-bird-提前购买">
  <img src="staff-zh-320-discounts-%E7%BC%96%E8%BE%91-Early-bird.png" width="200" alt="staff-zh-320-discounts-编辑-Early-bird" title="staff-zh-320-discounts-编辑-Early-bird">
  <img src="staff-zh-320-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E5%BC%80%E5%A7%8B-2026%E5%B9%B412%E6%9C%8812%E6%97%A5.png" width="200" alt="staff-zh-320-discounts-编辑-Staff-weekend-开始-2026年12月12日" title="staff-zh-320-discounts-编辑-Staff-weekend-开始-2026年12月12日">
  <img src="staff-zh-320-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E5%BC%80%E5%A7%8B.png" width="200" alt="staff-zh-320-discounts-编辑-Staff-weekend-开始" title="staff-zh-320-discounts-编辑-Staff-weekend-开始">
  <img src="staff-zh-320-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E6%96%B9%E5%90%91.png" width="200" alt="staff-zh-320-discounts-编辑-Staff-weekend-方向" title="staff-zh-320-discounts-编辑-Staff-weekend-方向">
  <img src="staff-zh-320-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E6%98%9F%E6%9C%9F.png" width="200" alt="staff-zh-320-discounts-编辑-Staff-weekend-星期" title="staff-zh-320-discounts-编辑-Staff-weekend-星期">
  <img src="staff-zh-320-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E7%BB%93%E6%9D%9F-2027%E5%B9%B42%E6%9C%8817%E6%97%A5.png" width="200" alt="staff-zh-320-discounts-编辑-Staff-weekend-结束-2027年2月17日" title="staff-zh-320-discounts-编辑-Staff-weekend-结束-2027年2月17日">
  <img src="staff-zh-320-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E7%BB%93%E6%9D%9F.png" width="200" alt="staff-zh-320-discounts-编辑-Staff-weekend-结束" title="staff-zh-320-discounts-编辑-Staff-weekend-结束">
  <img src="staff-zh-320-discounts-%E7%BC%96%E8%BE%91-Staff-weekend.png" width="200" alt="staff-zh-320-discounts-编辑-Staff-weekend" title="staff-zh-320-discounts-编辑-Staff-weekend">
  <img src="staff-zh-320-fees-%E4%B8%8B%E4%B8%80%E4%B8%AA%E5%8D%B3%E5%B0%86%E7%94%9F%E6%95%88%E7%9A%84%E6%9B%B4%E6%94%B9-%E5%BD%93%E5%89%8D%E6%89%8B%E7%BB%AD%E8%B4%B9.png" width="200" alt="staff-zh-320-fees-下一个即将生效的更改-当前手续费" title="staff-zh-320-fees-下一个即将生效的更改-当前手续费">
  <img src="staff-zh-320-fees-%E4%BB%85%E4%BD%9C%E5%90%8E%E5%A4%87.png" width="200" alt="staff-zh-320-fees-仅作后备" title="staff-zh-320-fees-仅作后备">
  <img src="staff-zh-320-fees-%E5%8F%91%E9%80%81%E7%BB%99%E6%89%80%E6%9C%89%E7%94%A8%E6%88%B7.png" width="200" alt="staff-zh-320-fees-发送给所有用户" title="staff-zh-320-fees-发送给所有用户">
  <img src="staff-zh-320-fees-%E5%8F%96%E6%B6%88%E6%89%80%E9%80%89-1-.png" width="200" alt="staff-zh-320-fees-取消所选-1-" title="staff-zh-320-fees-取消所选-1-">
  <img src="staff-zh-320-fees-%E6%8F%90%E6%AC%BE.png" width="200" alt="staff-zh-320-fees-提款" title="staff-zh-320-fees-提款">
  <img src="staff-zh-320-fees-%E6%B7%BB%E5%8A%A0%E6%9B%B4%E6%94%B9-fee-add-Deposit.png" width="200" alt="staff-zh-320-fees-添加更改-fee-add-Deposit" title="staff-zh-320-fees-添加更改-fee-add-Deposit">
  <img src="staff-zh-320-fees-%E6%B7%BB%E5%8A%A0%E6%9B%B4%E6%94%B9-fee-add-Termination.png" width="200" alt="staff-zh-320-fees-添加更改-fee-add-Termination" title="staff-zh-320-fees-添加更改-fee-add-Termination">
  <img src="staff-zh-320-fees-%E6%B7%BB%E5%8A%A0%E6%9B%B4%E6%94%B9-%E9%80%89%E6%8B%A9%E6%97%A5%E6%9C%9F.png" width="200" alt="staff-zh-320-fees-添加更改-选择日期" title="staff-zh-320-fees-添加更改-选择日期">
  <img src="staff-zh-320-fees-%E6%B7%BB%E5%8A%A0%E6%9B%B4%E6%94%B9.png" width="200" alt="staff-zh-320-fees-添加更改" title="staff-zh-320-fees-添加更改">
  <img src="staff-zh-320-partners-2026%E5%B9%B411%E6%9C%881%E6%97%A5.png" width="200" alt="staff-zh-320-partners-2026年11月1日" title="staff-zh-320-partners-2026年11月1日">
  <img src="staff-zh-320-partners-2026%E5%B9%B411%E6%9C%8830%E6%97%A5.png" width="200" alt="staff-zh-320-partners-2026年11月30日" title="staff-zh-320-partners-2026年11月30日">
  <img src="staff-zh-320-partners-%E5%8F%96%E6%B6%88%E6%A0%87%E8%AE%B0-northstar-%E4%B8%BA%E5%90%88%E4%BD%9C%E4%BC%99%E4%BC%B4.png" width="200" alt="staff-zh-320-partners-取消标记-northstar-为合作伙伴" title="staff-zh-320-partners-取消标记-northstar-为合作伙伴">
  <img src="staff-zh-320-partners-%E5%8F%96%E6%B6%88%E6%A0%87%E8%AE%B0-staff-siti-%E4%B8%BA%E5%90%88%E4%BD%9C%E4%BC%99%E4%BC%B4.png" width="200" alt="staff-zh-320-partners-取消标记-staff-siti-为合作伙伴" title="staff-zh-320-partners-取消标记-staff-siti-为合作伙伴">
  <img src="staff-zh-320-purchase-staff-confirm-card.png" width="200" alt="staff-zh-320-purchase-staff-confirm-card" title="staff-zh-320-purchase-staff-confirm-card">
  <img src="staff-zh-320-purchase-staff-confirm-wallet.png" width="200" alt="staff-zh-320-purchase-staff-confirm-wallet" title="staff-zh-320-purchase-staff-confirm-wallet">
  <img src="staff-zh-320-purchase-staff-%E5%A6%82%E6%88%90%E5%8A%9F%E4%B9%B0%E5%88%B0%E7%A5%A8-10-80-%E6%9F%A5%E7%9C%8B%E6%98%8E%E7%BB%86.png" width="200" alt="staff-zh-320-purchase-staff-如成功买到票-10-80-查看明细" title="staff-zh-320-purchase-staff-如成功买到票-10-80-查看明细">
  <img src="staff-zh-320-purchase-staff-%E6%89%93%E5%BC%80%E8%8F%9C%E5%8D%95.png" width="200" alt="staff-zh-320-purchase-staff-打开菜单" title="staff-zh-320-purchase-staff-打开菜单">
  <img src="staff-zh-320-purchase-staff-%E6%8A%A4%E7%85%A7%E5%88%B0%E6%9C%9F%E6%97%A5.png" width="200" alt="staff-zh-320-purchase-staff-护照到期日" title="staff-zh-320-purchase-staff-护照到期日">
  <img src="staff-zh-320-purchase-staff-%E9%80%89%E6%8B%A9%E5%B7%B2%E4%BF%9D%E5%AD%98%E7%9A%84%E4%B9%98%E5%AE%A2.png" width="200" alt="staff-zh-320-purchase-staff-选择已保存的乘客" title="staff-zh-320-purchase-staff-选择已保存的乘客">
  <img src="staff-zh-320-stats-%E7%AE%A1%E7%90%86%E9%87%8C%E7%A8%8B%E7%A2%91-2026%E5%B9%B412%E6%9C%8819%E6%97%A5.png" width="200" alt="staff-zh-320-stats-管理里程碑-2026年12月19日" title="staff-zh-320-stats-管理里程碑-2026年12月19日">
  <img src="staff-zh-320-stats-%E7%AE%A1%E7%90%86%E9%87%8C%E7%A8%8B%E7%A2%91.png" width="200" alt="staff-zh-320-stats-管理里程碑" title="staff-zh-320-stats-管理里程碑">
  <img src="staff-zh-320-user-detail-%E6%98%BE%E7%A4%BA%E8%AF%A6%E6%83%85.png" width="200" alt="staff-zh-320-user-detail-显示详情" title="staff-zh-320-user-detail-显示详情">
  <img src="staff-zh-320-user-detail-%E6%B7%BB%E5%8A%A0%E6%A0%87%E7%AD%BE.png" width="200" alt="staff-zh-320-user-detail-添加标签" title="staff-zh-320-user-detail-添加标签">
  <img src="staff-zh-320-user-detail-%E6%B8%85%E9%99%A4%E8%B4%A6%E6%88%B7.png" width="200" alt="staff-zh-320-user-detail-清除账户" title="staff-zh-320-user-detail-清除账户">
  <img src="staff-zh-320-user-detail-%E7%A7%BB%E9%99%A4%E6%A0%87%E7%AD%BE-frequent-traveller.png" width="200" alt="staff-zh-320-user-detail-移除标签-frequent-traveller" title="staff-zh-320-user-detail-移除标签-frequent-traveller">
  <img src="staff-zh-320-wallet-detail-staff-%E5%A2%9E%E5%8A%A0%E5%8F%AF%E7%94%A8%E4%BD%99%E9%A2%9D.png" width="200" alt="staff-zh-320-wallet-detail-staff-增加可用余额" title="staff-zh-320-wallet-detail-staff-增加可用余额">
  <img src="staff-zh-320-wallet-detail-staff-%E6%89%A3%E9%99%A4%E5%8F%AF%E7%94%A8%E4%BD%99%E9%A2%9D.png" width="200" alt="staff-zh-320-wallet-detail-staff-扣除可用余额" title="staff-zh-320-wallet-detail-staff-扣除可用余额">
  <img src="staff-zh-320-wallet-detail-staff-%E8%B5%A0%E9%80%81%E4%BF%83%E9%94%80%E7%A7%AF%E5%88%86.png" width="200" alt="staff-zh-320-wallet-detail-staff-赠送促销积分" title="staff-zh-320-wallet-detail-staff-赠送促销积分">
  <img src="staff-zh-320-withdrawal-detail-staff-%E7%AB%8B%E5%8D%B3%E5%AF%B9%E8%B4%A6.png" width="200" alt="staff-zh-320-withdrawal-detail-staff-立即对账" title="staff-zh-320-withdrawal-detail-staff-立即对账">
</p>

## 中文 · 390px

### Signed out

<p>
  <img src="out-zh-390-card-updated-%E8%AF%AD%E8%A8%80.png" width="200" alt="out-zh-390-card-updated-语言" title="out-zh-390-card-updated-语言">
  <img src="out-zh-390-landing-2026%E5%B9%B412%E6%9C%8819%E6%97%A5.png" width="200" alt="out-zh-390-landing-2026年12月19日" title="out-zh-390-landing-2026年12月19日">
</p>

### New user (no account yet)

<p>
  <img src="new-zh-390-register-%E6%89%93%E5%BC%80%E8%8F%9C%E5%8D%95.png" width="200" alt="new-zh-390-register-打开菜单" title="new-zh-390-register-打开菜单">
</p>

### Signed in (customer)

<p>
  <img src="in-zh-390-booking-detail-%E5%8F%96%E6%B6%88.png" width="200" alt="in-zh-390-booking-detail-取消" title="in-zh-390-booking-detail-取消">
  <img src="in-zh-390-booking-detail-%E5%BD%93%E6%82%A8%E5%89%8D%E9%9D%A2%E7%9A%84%E9%A2%84%E8%AE%A2%E5%AE%8C%E6%88%90%E6%88%96%E5%8F%96%E6%B6%88%E6%97%B6-%E6%82%A8%E7%9A%84%E6%8E%92%E9%98%9F%E4%BD%8D%E7%BD%AE%E4%BC%9A%E6%9B%B4%E6%96%B0-%E5%89%8D%E9%9D%A2%E7%9A%84%E8%BD%A6%E7%A5%A8.png" width="200" alt="in-zh-390-booking-detail-当您前面的预订完成或取消时-您的排队位置会更新-前面的车票" title="in-zh-390-booking-detail-当您前面的预订完成或取消时-您的排队位置会更新-前面的车票">
  <img src="in-zh-390-booking-detail-%E8%B4%A6%E6%88%B7.png" width="200" alt="in-zh-390-booking-detail-账户" title="in-zh-390-booking-detail-账户">
  <img src="in-zh-390-bookings-%E5%87%BA%E5%8F%91%E6%97%B6%E9%97%B4.png" width="200" alt="in-zh-390-bookings-出发时间" title="in-zh-390-bookings-出发时间">
  <img src="in-zh-390-bookings-%E6%8E%92%E5%BA%8F%E6%96%B9%E5%BC%8F.png" width="200" alt="in-zh-390-bookings-排序方式" title="in-zh-390-bookings-排序方式">
  <img src="in-zh-390-bookings-%E7%AC%AC-1-%E9%A1%B5-%E5%85%B1-2-%E9%A1%B5.png" width="200" alt="in-zh-390-bookings-第-1-页-共-2-页" title="in-zh-390-bookings-第-1-页-共-2-页">
  <img src="in-zh-390-bookings-%E9%80%80%E7%A5%A8.png" width="200" alt="in-zh-390-bookings-退票" title="in-zh-390-bookings-退票">
  <img src="in-zh-390-bookings-%E9%80%89%E6%8B%A9%E6%97%A5%E6%9C%9F.png" width="200" alt="in-zh-390-bookings-选择日期" title="in-zh-390-bookings-选择日期">
  <img src="in-zh-390-deposit-%E5%85%85%E5%80%BC%E9%87%91%E9%A2%9D.png" width="200" alt="in-zh-390-deposit-充值金额" title="in-zh-390-deposit-充值金额">
  <img src="in-zh-390-landing-in-2026%E5%B9%B412%E6%9C%8819%E6%97%A5.png" width="200" alt="in-zh-390-landing-in-2026年12月19日" title="in-zh-390-landing-in-2026年12月19日">
  <img src="in-zh-390-passengers-%E5%88%9B%E5%BB%BA%E4%B9%98%E5%AE%A2-%E6%8A%A4%E7%85%A7%E5%88%B0%E6%9C%9F%E6%97%A5.png" width="200" alt="in-zh-390-passengers-创建乘客-护照到期日" title="in-zh-390-passengers-创建乘客-护照到期日">
  <img src="in-zh-390-passengers-%E5%88%9B%E5%BB%BA%E4%B9%98%E5%AE%A2.png" width="200" alt="in-zh-390-passengers-创建乘客" title="in-zh-390-passengers-创建乘客">
  <img src="in-zh-390-passengers-%E5%88%A0%E9%99%A4-LIM-MEI-LING.png" width="200" alt="in-zh-390-passengers-删除-LIM-MEI-LING" title="in-zh-390-passengers-删除-LIM-MEI-LING">
  <img src="in-zh-390-passengers-%E5%88%A0%E9%99%A4-TAN-AH-KOW.png" width="200" alt="in-zh-390-passengers-删除-TAN-AH-KOW" title="in-zh-390-passengers-删除-TAN-AH-KOW">
  <img src="in-zh-390-passengers-%E7%BC%96%E8%BE%91-LIM-MEI-LING-2030%E5%B9%B41%E6%9C%882%E6%97%A5.png" width="200" alt="in-zh-390-passengers-编辑-LIM-MEI-LING-2030年1月2日" title="in-zh-390-passengers-编辑-LIM-MEI-LING-2030年1月2日">
  <img src="in-zh-390-passengers-%E7%BC%96%E8%BE%91-LIM-MEI-LING.png" width="200" alt="in-zh-390-passengers-编辑-LIM-MEI-LING" title="in-zh-390-passengers-编辑-LIM-MEI-LING">
  <img src="in-zh-390-passengers-%E7%BC%96%E8%BE%91-TAN-AH-KOW-2031%E5%B9%B48%E6%9C%8814%E6%97%A5.png" width="200" alt="in-zh-390-passengers-编辑-TAN-AH-KOW-2031年8月14日" title="in-zh-390-passengers-编辑-TAN-AH-KOW-2031年8月14日">
  <img src="in-zh-390-passengers-%E7%BC%96%E8%BE%91-TAN-AH-KOW.png" width="200" alt="in-zh-390-passengers-编辑-TAN-AH-KOW" title="in-zh-390-passengers-编辑-TAN-AH-KOW">
  <img src="in-zh-390-payment-methods-%E7%A7%BB%E9%99%A4%E9%93%B6%E8%A1%8C%E5%8D%A1.png" width="200" alt="in-zh-390-payment-methods-移除银行卡" title="in-zh-390-payment-methods-移除银行卡">
  <img src="in-zh-390-profile-%E6%AD%A4%E5%80%BC%E6%97%A0%E6%B3%95%E6%9B%B4%E6%94%B9-.png" width="200" alt="in-zh-390-profile-此值无法更改-" title="in-zh-390-profile-此值无法更改-">
  <img src="in-zh-390-profile-%E8%BF%99%E6%98%AF%E4%B8%8E%E6%82%A8%E7%9A%84%E7%99%BB%E5%BD%95%E6%96%B9%E5%BC%8F%E5%85%B3%E8%81%94%E7%9A%84.png" width="200" alt="in-zh-390-profile-这是与您的登录方式关联的" title="in-zh-390-profile-这是与您的登录方式关联的">
  <img src="in-zh-390-profile-%E8%BF%99%E6%98%AF%E7%94%B1%E6%82%A8%E7%9A%84-OAuth-%E6%8F%90%E4%BE%9B%E5%95%86%E8%87%AA%E5%8A%A8%E7%94%9F%E6%88%90%E7%9A%84.png" width="200" alt="in-zh-390-profile-这是由您的-OAuth-提供商自动生成的" title="in-zh-390-profile-这是由您的-OAuth-提供商自动生成的">
  <img src="in-zh-390-purchase-confirm-card.png" width="200" alt="in-zh-390-purchase-confirm-card" title="in-zh-390-purchase-confirm-card">
  <img src="in-zh-390-purchase-confirm-wallet.png" width="200" alt="in-zh-390-purchase-confirm-wallet" title="in-zh-390-purchase-confirm-wallet">
  <img src="in-zh-390-purchase-success-%E6%89%93%E5%BC%80%E8%8F%9C%E5%8D%95.png" width="200" alt="in-zh-390-purchase-success-打开菜单" title="in-zh-390-purchase-success-打开菜单">
  <img src="in-zh-390-purchase-%E5%A6%82%E6%88%90%E5%8A%9F%E4%B9%B0%E5%88%B0%E7%A5%A8-10-80-%E6%9F%A5%E7%9C%8B%E6%98%8E%E7%BB%86.png" width="200" alt="in-zh-390-purchase-如成功买到票-10-80-查看明细" title="in-zh-390-purchase-如成功买到票-10-80-查看明细">
  <img src="in-zh-390-purchase-%E6%8A%A4%E7%85%A7%E5%88%B0%E6%9C%9F%E6%97%A5.png" width="200" alt="in-zh-390-purchase-护照到期日" title="in-zh-390-purchase-护照到期日">
  <img src="in-zh-390-purchase-%E9%80%89%E6%8B%A9%E5%B7%B2%E4%BF%9D%E5%AD%98%E7%9A%84%E4%B9%98%E5%AE%A2.png" width="200" alt="in-zh-390-purchase-选择已保存的乘客" title="in-zh-390-purchase-选择已保存的乘客">
  <img src="in-zh-390-schedules-in--10-80-%E6%9F%A5%E7%9C%8B%E4%BB%B7%E6%A0%BC%E6%98%8E%E7%BB%86.png" width="200" alt="in-zh-390-schedules-in--10-80-查看价格明细" title="in-zh-390-schedules-in--10-80-查看价格明细">
  <img src="in-zh-390-schedules-in--12-00-%E6%9F%A5%E7%9C%8B%E4%BB%B7%E6%A0%BC%E6%98%8E%E7%BB%86.png" width="200" alt="in-zh-390-schedules-in--12-00-查看价格明细" title="in-zh-390-schedules-in--12-00-查看价格明细">
  <img src="in-zh-390-schedules-in--14-00-%E6%9F%A5%E7%9C%8B%E4%BB%B7%E6%A0%BC%E6%98%8E%E7%BB%86.png" width="200" alt="in-zh-390-schedules-in--14-00-查看价格明细" title="in-zh-390-schedules-in--14-00-查看价格明细">
  <img src="in-zh-390-schedules-in-%E5%87%BA%E8%A1%8C%E6%97%A5%E6%9C%9F-2026%E5%B9%B412%E6%9C%8822%E6%97%A5.png" width="200" alt="in-zh-390-schedules-in-出行日期-2026年12月22日" title="in-zh-390-schedules-in-出行日期-2026年12月22日">
  <img src="in-zh-390-transactions-%E4%BA%A4%E6%98%93%E7%B1%BB%E5%9E%8B.png" width="200" alt="in-zh-390-transactions-交易类型" title="in-zh-390-transactions-交易类型">
  <img src="in-zh-390-transactions-%E6%97%A5%E6%9C%9F%E8%8C%83%E5%9B%B4.png" width="200" alt="in-zh-390-transactions-日期范围" title="in-zh-390-transactions-日期范围">
  <img src="in-zh-390-withdrawals-%E5%8F%96%E6%B6%88%E6%8F%90%E6%AC%BE.png" width="200" alt="in-zh-390-withdrawals-取消提款" title="in-zh-390-withdrawals-取消提款">
  <img src="in-zh-390-withdrawals-%E7%8A%B6%E6%80%81.png" width="200" alt="in-zh-390-withdrawals-状态" title="in-zh-390-withdrawals-状态">
  <img src="in-zh-390-withdrawals-%E8%BF%9B%E8%A1%8C%E6%8F%90%E6%AC%BE.png" width="200" alt="in-zh-390-withdrawals-进行提款" title="in-zh-390-withdrawals-进行提款">
</p>

### Staff

<p>
  <img src="staff-zh-390-analysis-2026%E5%B9%B411%E6%9C%8819%E6%97%A5.png" width="200" alt="staff-zh-390-analysis-2026年11月19日" title="staff-zh-390-analysis-2026年11月19日">
  <img src="staff-zh-390-analysis-2026%E5%B9%B412%E6%9C%8819%E6%97%A5.png" width="200" alt="staff-zh-390-analysis-2026年12月19日" title="staff-zh-390-analysis-2026年12月19日">
  <img src="staff-zh-390-analysis-%E8%B4%A6%E6%88%B7.png" width="200" alt="staff-zh-390-analysis-账户" title="staff-zh-390-analysis-账户">
  <img src="staff-zh-390-bookings-other-%E5%87%BA%E5%8F%91%E6%97%B6%E9%97%B4.png" width="200" alt="staff-zh-390-bookings-other-出发时间" title="staff-zh-390-bookings-other-出发时间">
  <img src="staff-zh-390-bookings-other-%E5%8F%96%E6%B6%88.png" width="200" alt="staff-zh-390-bookings-other-取消" title="staff-zh-390-bookings-other-取消">
  <img src="staff-zh-390-bookings-other-%E5%AE%8C%E6%88%90%E9%A2%84%E8%AE%A2.png" width="200" alt="staff-zh-390-bookings-other-完成预订" title="staff-zh-390-bookings-other-完成预订">
  <img src="staff-zh-390-bookings-other-%E6%8E%92%E5%BA%8F%E6%96%B9%E5%BC%8F.png" width="200" alt="staff-zh-390-bookings-other-排序方式" title="staff-zh-390-bookings-other-排序方式">
  <img src="staff-zh-390-bookings-other-%E6%98%BE%E7%A4%BA-WONG-K-X-%E7%9A%84%E8%AF%A6%E6%83%85.png" width="200" alt="staff-zh-390-bookings-other-显示-WONG-K-X-的详情" title="staff-zh-390-bookings-other-显示-WONG-K-X-的详情">
  <img src="staff-zh-390-bookings-other-%E9%80%80%E7%A5%A8.png" width="200" alt="staff-zh-390-bookings-other-退票" title="staff-zh-390-bookings-other-退票">
  <img src="staff-zh-390-bookings-other-%E9%80%89%E6%8B%A9%E6%97%A5%E6%9C%9F.png" width="200" alt="staff-zh-390-bookings-other-选择日期" title="staff-zh-390-bookings-other-选择日期">
  <img src="staff-zh-390-costs-%E5%88%A0%E9%99%A4-Festive-promo.png" width="200" alt="staff-zh-390-costs-删除-Festive-promo" title="staff-zh-390-costs-删除-Festive-promo">
  <img src="staff-zh-390-costs-%E5%88%A0%E9%99%A4-Late-purchase.png" width="200" alt="staff-zh-390-costs-删除-Late-purchase" title="staff-zh-390-costs-删除-Late-purchase">
  <img src="staff-zh-390-costs-%E5%88%A0%E9%99%A4-Peak-weekend-surcharge.png" width="200" alt="staff-zh-390-costs-删除-Peak-weekend-surcharge" title="staff-zh-390-costs-删除-Peak-weekend-surcharge">
  <img src="staff-zh-390-costs-%E6%96%B0%E5%8A%A0%E5%9D%A1%E6%97%B6%E9%97%B4%E7%AA%97%E5%8F%A3%E5%BC%80%E5%A7%8B.png" width="200" alt="staff-zh-390-costs-新加坡时间窗口开始" title="staff-zh-390-costs-新加坡时间窗口开始">
  <img src="staff-zh-390-costs-%E6%96%B0%E5%8A%A0%E5%9D%A1%E6%97%B6%E9%97%B4%E7%AA%97%E5%8F%A3%E7%BB%93%E6%9D%9F.png" width="200" alt="staff-zh-390-costs-新加坡时间窗口结束" title="staff-zh-390-costs-新加坡时间窗口结束">
  <img src="staff-zh-390-costs-%E6%96%B0%E5%A2%9E%E6%94%BF%E7%AD%96.png" width="200" alt="staff-zh-390-costs-新增政策" title="staff-zh-390-costs-新增政策">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E5%87%BA%E5%8F%91%E6%97%B6%E9%97%B4.png" width="200" alt="staff-zh-390-costs-编辑-Festive-promo-出发时间" title="staff-zh-390-costs-编辑-Festive-promo-出发时间">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E5%87%BA%E8%A1%8C%E6%97%A5%E6%9C%9F-2026%E5%B9%B412%E6%9C%8825%E6%97%A5.png" width="200" alt="staff-zh-390-costs-编辑-Festive-promo-出行日期-2026年12月25日" title="staff-zh-390-costs-编辑-Festive-promo-出行日期-2026年12月25日">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E5%BC%80%E5%A7%8B-2026%E5%B9%B412%E6%9C%8819%E6%97%A5.png" width="200" alt="staff-zh-390-costs-编辑-Festive-promo-开始-2026年12月19日" title="staff-zh-390-costs-编辑-Festive-promo-开始-2026年12月19日">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E5%BC%80%E5%A7%8B.png" width="200" alt="staff-zh-390-costs-编辑-Festive-promo-开始" title="staff-zh-390-costs-编辑-Festive-promo-开始">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E7%BB%93%E6%9D%9F-2027%E5%B9%B41%E6%9C%8818%E6%97%A5.png" width="200" alt="staff-zh-390-costs-编辑-Festive-promo-结束-2027年1月18日" title="staff-zh-390-costs-编辑-Festive-promo-结束-2027年1月18日">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Festive-promo-%E7%BB%93%E6%9D%9F.png" width="200" alt="staff-zh-390-costs-编辑-Festive-promo-结束" title="staff-zh-390-costs-编辑-Festive-promo-结束">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Festive-promo.png" width="200" alt="staff-zh-390-costs-编辑-Festive-promo" title="staff-zh-390-costs-编辑-Festive-promo">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Late-purchase-%E6%8F%90%E5%89%8D%E6%97%B6%E9%95%BF.png" width="200" alt="staff-zh-390-costs-编辑-Late-purchase-提前时长" title="staff-zh-390-costs-编辑-Late-purchase-提前时长">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Late-purchase.png" width="200" alt="staff-zh-390-costs-编辑-Late-purchase" title="staff-zh-390-costs-编辑-Late-purchase">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Peak-weekend-surcharge-%E6%96%B9%E5%90%91.png" width="200" alt="staff-zh-390-costs-编辑-Peak-weekend-surcharge-方向" title="staff-zh-390-costs-编辑-Peak-weekend-surcharge-方向">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Peak-weekend-surcharge-%E6%98%9F%E6%9C%9F.png" width="200" alt="staff-zh-390-costs-编辑-Peak-weekend-surcharge-星期" title="staff-zh-390-costs-编辑-Peak-weekend-surcharge-星期">
  <img src="staff-zh-390-costs-%E7%BC%96%E8%BE%91-Peak-weekend-surcharge.png" width="200" alt="staff-zh-390-costs-编辑-Peak-weekend-surcharge" title="staff-zh-390-costs-编辑-Peak-weekend-surcharge">
  <img src="staff-zh-390-discounts-%E5%88%9B%E5%BB%BA%E6%8A%98%E6%89%A3.png" width="200" alt="staff-zh-390-discounts-创建折扣" title="staff-zh-390-discounts-创建折扣">
  <img src="staff-zh-390-discounts-%E5%88%A0%E9%99%A4-Early-bird.png" width="200" alt="staff-zh-390-discounts-删除-Early-bird" title="staff-zh-390-discounts-删除-Early-bird">
  <img src="staff-zh-390-discounts-%E5%88%A0%E9%99%A4-Staff-weekend.png" width="200" alt="staff-zh-390-discounts-删除-Staff-weekend" title="staff-zh-390-discounts-删除-Staff-weekend">
  <img src="staff-zh-390-discounts-%E5%8C%B9%E9%85%8D%E6%A8%A1%E5%BC%8F.png" width="200" alt="staff-zh-390-discounts-匹配模式" title="staff-zh-390-discounts-匹配模式">
  <img src="staff-zh-390-discounts-%E6%8A%98%E6%89%A3%E7%B1%BB%E5%9E%8B.png" width="200" alt="staff-zh-390-discounts-折扣类型" title="staff-zh-390-discounts-折扣类型">
  <img src="staff-zh-390-discounts-%E7%8A%B6%E6%80%81.png" width="200" alt="staff-zh-390-discounts-状态" title="staff-zh-390-discounts-状态">
  <img src="staff-zh-390-discounts-%E7%BC%96%E8%BE%91-Early-bird-%E5%87%BA%E5%8F%91%E6%97%B6%E9%97%B4.png" width="200" alt="staff-zh-390-discounts-编辑-Early-bird-出发时间" title="staff-zh-390-discounts-编辑-Early-bird-出发时间">
  <img src="staff-zh-390-discounts-%E7%BC%96%E8%BE%91-Early-bird-%E6%8F%90%E5%89%8D%E8%B4%AD%E4%B9%B0.png" width="200" alt="staff-zh-390-discounts-编辑-Early-bird-提前购买" title="staff-zh-390-discounts-编辑-Early-bird-提前购买">
  <img src="staff-zh-390-discounts-%E7%BC%96%E8%BE%91-Early-bird.png" width="200" alt="staff-zh-390-discounts-编辑-Early-bird" title="staff-zh-390-discounts-编辑-Early-bird">
  <img src="staff-zh-390-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E5%BC%80%E5%A7%8B-2026%E5%B9%B412%E6%9C%8812%E6%97%A5.png" width="200" alt="staff-zh-390-discounts-编辑-Staff-weekend-开始-2026年12月12日" title="staff-zh-390-discounts-编辑-Staff-weekend-开始-2026年12月12日">
  <img src="staff-zh-390-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E5%BC%80%E5%A7%8B.png" width="200" alt="staff-zh-390-discounts-编辑-Staff-weekend-开始" title="staff-zh-390-discounts-编辑-Staff-weekend-开始">
  <img src="staff-zh-390-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E6%96%B9%E5%90%91.png" width="200" alt="staff-zh-390-discounts-编辑-Staff-weekend-方向" title="staff-zh-390-discounts-编辑-Staff-weekend-方向">
  <img src="staff-zh-390-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E6%98%9F%E6%9C%9F.png" width="200" alt="staff-zh-390-discounts-编辑-Staff-weekend-星期" title="staff-zh-390-discounts-编辑-Staff-weekend-星期">
  <img src="staff-zh-390-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E7%BB%93%E6%9D%9F-2027%E5%B9%B42%E6%9C%8817%E6%97%A5.png" width="200" alt="staff-zh-390-discounts-编辑-Staff-weekend-结束-2027年2月17日" title="staff-zh-390-discounts-编辑-Staff-weekend-结束-2027年2月17日">
  <img src="staff-zh-390-discounts-%E7%BC%96%E8%BE%91-Staff-weekend-%E7%BB%93%E6%9D%9F.png" width="200" alt="staff-zh-390-discounts-编辑-Staff-weekend-结束" title="staff-zh-390-discounts-编辑-Staff-weekend-结束">
  <img src="staff-zh-390-discounts-%E7%BC%96%E8%BE%91-Staff-weekend.png" width="200" alt="staff-zh-390-discounts-编辑-Staff-weekend" title="staff-zh-390-discounts-编辑-Staff-weekend">
  <img src="staff-zh-390-fees-%E4%B8%8B%E4%B8%80%E4%B8%AA%E5%8D%B3%E5%B0%86%E7%94%9F%E6%95%88%E7%9A%84%E6%9B%B4%E6%94%B9-%E5%BD%93%E5%89%8D%E6%89%8B%E7%BB%AD%E8%B4%B9.png" width="200" alt="staff-zh-390-fees-下一个即将生效的更改-当前手续费" title="staff-zh-390-fees-下一个即将生效的更改-当前手续费">
  <img src="staff-zh-390-fees-%E4%BB%85%E4%BD%9C%E5%90%8E%E5%A4%87.png" width="200" alt="staff-zh-390-fees-仅作后备" title="staff-zh-390-fees-仅作后备">
  <img src="staff-zh-390-fees-%E5%8F%91%E9%80%81%E7%BB%99%E6%89%80%E6%9C%89%E7%94%A8%E6%88%B7.png" width="200" alt="staff-zh-390-fees-发送给所有用户" title="staff-zh-390-fees-发送给所有用户">
  <img src="staff-zh-390-fees-%E5%8F%96%E6%B6%88%E6%89%80%E9%80%89-1-.png" width="200" alt="staff-zh-390-fees-取消所选-1-" title="staff-zh-390-fees-取消所选-1-">
  <img src="staff-zh-390-fees-%E6%8F%90%E6%AC%BE.png" width="200" alt="staff-zh-390-fees-提款" title="staff-zh-390-fees-提款">
  <img src="staff-zh-390-fees-%E6%B7%BB%E5%8A%A0%E6%9B%B4%E6%94%B9-fee-add-Deposit.png" width="200" alt="staff-zh-390-fees-添加更改-fee-add-Deposit" title="staff-zh-390-fees-添加更改-fee-add-Deposit">
  <img src="staff-zh-390-fees-%E6%B7%BB%E5%8A%A0%E6%9B%B4%E6%94%B9-fee-add-Termination.png" width="200" alt="staff-zh-390-fees-添加更改-fee-add-Termination" title="staff-zh-390-fees-添加更改-fee-add-Termination">
  <img src="staff-zh-390-fees-%E6%B7%BB%E5%8A%A0%E6%9B%B4%E6%94%B9-%E9%80%89%E6%8B%A9%E6%97%A5%E6%9C%9F.png" width="200" alt="staff-zh-390-fees-添加更改-选择日期" title="staff-zh-390-fees-添加更改-选择日期">
  <img src="staff-zh-390-fees-%E6%B7%BB%E5%8A%A0%E6%9B%B4%E6%94%B9.png" width="200" alt="staff-zh-390-fees-添加更改" title="staff-zh-390-fees-添加更改">
  <img src="staff-zh-390-partners-2026%E5%B9%B411%E6%9C%881%E6%97%A5.png" width="200" alt="staff-zh-390-partners-2026年11月1日" title="staff-zh-390-partners-2026年11月1日">
  <img src="staff-zh-390-partners-2026%E5%B9%B411%E6%9C%8830%E6%97%A5.png" width="200" alt="staff-zh-390-partners-2026年11月30日" title="staff-zh-390-partners-2026年11月30日">
  <img src="staff-zh-390-partners-%E5%8F%96%E6%B6%88%E6%A0%87%E8%AE%B0-northstar-%E4%B8%BA%E5%90%88%E4%BD%9C%E4%BC%99%E4%BC%B4.png" width="200" alt="staff-zh-390-partners-取消标记-northstar-为合作伙伴" title="staff-zh-390-partners-取消标记-northstar-为合作伙伴">
  <img src="staff-zh-390-partners-%E5%8F%96%E6%B6%88%E6%A0%87%E8%AE%B0-staff-siti-%E4%B8%BA%E5%90%88%E4%BD%9C%E4%BC%99%E4%BC%B4.png" width="200" alt="staff-zh-390-partners-取消标记-staff-siti-为合作伙伴" title="staff-zh-390-partners-取消标记-staff-siti-为合作伙伴">
  <img src="staff-zh-390-purchase-staff-confirm-card.png" width="200" alt="staff-zh-390-purchase-staff-confirm-card" title="staff-zh-390-purchase-staff-confirm-card">
  <img src="staff-zh-390-purchase-staff-confirm-wallet.png" width="200" alt="staff-zh-390-purchase-staff-confirm-wallet" title="staff-zh-390-purchase-staff-confirm-wallet">
  <img src="staff-zh-390-purchase-staff-%E5%A6%82%E6%88%90%E5%8A%9F%E4%B9%B0%E5%88%B0%E7%A5%A8-10-80-%E6%9F%A5%E7%9C%8B%E6%98%8E%E7%BB%86.png" width="200" alt="staff-zh-390-purchase-staff-如成功买到票-10-80-查看明细" title="staff-zh-390-purchase-staff-如成功买到票-10-80-查看明细">
  <img src="staff-zh-390-purchase-staff-%E6%89%93%E5%BC%80%E8%8F%9C%E5%8D%95.png" width="200" alt="staff-zh-390-purchase-staff-打开菜单" title="staff-zh-390-purchase-staff-打开菜单">
  <img src="staff-zh-390-purchase-staff-%E6%8A%A4%E7%85%A7%E5%88%B0%E6%9C%9F%E6%97%A5.png" width="200" alt="staff-zh-390-purchase-staff-护照到期日" title="staff-zh-390-purchase-staff-护照到期日">
  <img src="staff-zh-390-purchase-staff-%E9%80%89%E6%8B%A9%E5%B7%B2%E4%BF%9D%E5%AD%98%E7%9A%84%E4%B9%98%E5%AE%A2.png" width="200" alt="staff-zh-390-purchase-staff-选择已保存的乘客" title="staff-zh-390-purchase-staff-选择已保存的乘客">
  <img src="staff-zh-390-stats-%E7%AE%A1%E7%90%86%E9%87%8C%E7%A8%8B%E7%A2%91-2026%E5%B9%B412%E6%9C%8819%E6%97%A5.png" width="200" alt="staff-zh-390-stats-管理里程碑-2026年12月19日" title="staff-zh-390-stats-管理里程碑-2026年12月19日">
  <img src="staff-zh-390-stats-%E7%AE%A1%E7%90%86%E9%87%8C%E7%A8%8B%E7%A2%91.png" width="200" alt="staff-zh-390-stats-管理里程碑" title="staff-zh-390-stats-管理里程碑">
  <img src="staff-zh-390-user-detail-%E6%98%BE%E7%A4%BA%E8%AF%A6%E6%83%85.png" width="200" alt="staff-zh-390-user-detail-显示详情" title="staff-zh-390-user-detail-显示详情">
  <img src="staff-zh-390-user-detail-%E6%B7%BB%E5%8A%A0%E6%A0%87%E7%AD%BE.png" width="200" alt="staff-zh-390-user-detail-添加标签" title="staff-zh-390-user-detail-添加标签">
  <img src="staff-zh-390-user-detail-%E6%B8%85%E9%99%A4%E8%B4%A6%E6%88%B7.png" width="200" alt="staff-zh-390-user-detail-清除账户" title="staff-zh-390-user-detail-清除账户">
  <img src="staff-zh-390-user-detail-%E7%A7%BB%E9%99%A4%E6%A0%87%E7%AD%BE-frequent-traveller.png" width="200" alt="staff-zh-390-user-detail-移除标签-frequent-traveller" title="staff-zh-390-user-detail-移除标签-frequent-traveller">
  <img src="staff-zh-390-wallet-detail-staff-%E5%A2%9E%E5%8A%A0%E5%8F%AF%E7%94%A8%E4%BD%99%E9%A2%9D.png" width="200" alt="staff-zh-390-wallet-detail-staff-增加可用余额" title="staff-zh-390-wallet-detail-staff-增加可用余额">
  <img src="staff-zh-390-wallet-detail-staff-%E6%89%A3%E9%99%A4%E5%8F%AF%E7%94%A8%E4%BD%99%E9%A2%9D.png" width="200" alt="staff-zh-390-wallet-detail-staff-扣除可用余额" title="staff-zh-390-wallet-detail-staff-扣除可用余额">
  <img src="staff-zh-390-wallet-detail-staff-%E8%B5%A0%E9%80%81%E4%BF%83%E9%94%80%E7%A7%AF%E5%88%86.png" width="200" alt="staff-zh-390-wallet-detail-staff-赠送促销积分" title="staff-zh-390-wallet-detail-staff-赠送促销积分">
  <img src="staff-zh-390-withdrawal-detail-staff-%E7%AB%8B%E5%8D%B3%E5%AF%B9%E8%B4%A6.png" width="200" alt="staff-zh-390-withdrawal-detail-staff-立即对账" title="staff-zh-390-withdrawal-detail-staff-立即对账">
</p>

## Bahasa Melayu · 320px

### Signed out

<p>
  <img src="out-ms-320-card-updated-Bahasa.png" width="200" alt="out-ms-320-card-updated-Bahasa" title="out-ms-320-card-updated-Bahasa">
  <img src="out-ms-320-landing-19-Disember-2026.png" width="200" alt="out-ms-320-landing-19-Disember-2026" title="out-ms-320-landing-19-Disember-2026">
</p>

### New user (no account yet)

<p>
  <img src="new-ms-320-register-Buka-menu.png" width="200" alt="new-ms-320-register-Buka-menu" title="new-ms-320-register-Buka-menu">
</p>

### Signed in (customer)

<p>
  <img src="in-ms-320-booking-detail-Akaun.png" width="200" alt="in-ms-320-booking-detail-Akaun" title="in-ms-320-booking-detail-Akaun">
  <img src="in-ms-320-booking-detail-Batal.png" width="200" alt="in-ms-320-booking-detail-Batal" title="in-ms-320-booking-detail-Batal">
  <img src="in-ms-320-booking-detail-Kedudukan-anda-dikemas-kini-ap.png" width="200" alt="in-ms-320-booking-detail-Kedudukan-anda-dikemas-kini-ap" title="in-ms-320-booking-detail-Kedudukan-anda-dikemas-kini-ap">
  <img src="in-ms-320-bookings-Halaman-1-daripada-2.png" width="200" alt="in-ms-320-bookings-Halaman-1-daripada-2" title="in-ms-320-bookings-Halaman-1-daripada-2">
  <img src="in-ms-320-bookings-Masa-berlepas.png" width="200" alt="in-ms-320-bookings-Masa-berlepas" title="in-ms-320-bookings-Masa-berlepas">
  <img src="in-ms-320-bookings-Pilih-tarikh.png" width="200" alt="in-ms-320-bookings-Pilih-tarikh" title="in-ms-320-bookings-Pilih-tarikh">
  <img src="in-ms-320-bookings-Pulangkan-tiket.png" width="200" alt="in-ms-320-bookings-Pulangkan-tiket" title="in-ms-320-bookings-Pulangkan-tiket">
  <img src="in-ms-320-bookings-Susun-mengikut.png" width="200" alt="in-ms-320-bookings-Susun-mengikut" title="in-ms-320-bookings-Susun-mengikut">
  <img src="in-ms-320-deposit-Jumlah-deposit.png" width="200" alt="in-ms-320-deposit-Jumlah-deposit" title="in-ms-320-deposit-Jumlah-deposit">
  <img src="in-ms-320-landing-in-19-Disember-2026.png" width="200" alt="in-ms-320-landing-in-19-Disember-2026" title="in-ms-320-landing-in-19-Disember-2026">
  <img src="in-ms-320-passengers-Cipta-Penumpang-Tarikh-luput-pasport.png" width="200" alt="in-ms-320-passengers-Cipta-Penumpang-Tarikh-luput-pasport" title="in-ms-320-passengers-Cipta-Penumpang-Tarikh-luput-pasport">
  <img src="in-ms-320-passengers-Cipta-Penumpang.png" width="200" alt="in-ms-320-passengers-Cipta-Penumpang" title="in-ms-320-passengers-Cipta-Penumpang">
  <img src="in-ms-320-passengers-Edit-LIM-MEI-LING-2-Januari-2030.png" width="200" alt="in-ms-320-passengers-Edit-LIM-MEI-LING-2-Januari-2030" title="in-ms-320-passengers-Edit-LIM-MEI-LING-2-Januari-2030">
  <img src="in-ms-320-passengers-Edit-LIM-MEI-LING.png" width="200" alt="in-ms-320-passengers-Edit-LIM-MEI-LING" title="in-ms-320-passengers-Edit-LIM-MEI-LING">
  <img src="in-ms-320-passengers-Edit-TAN-AH-KOW-14-Ogos-2031.png" width="200" alt="in-ms-320-passengers-Edit-TAN-AH-KOW-14-Ogos-2031" title="in-ms-320-passengers-Edit-TAN-AH-KOW-14-Ogos-2031">
  <img src="in-ms-320-passengers-Edit-TAN-AH-KOW.png" width="200" alt="in-ms-320-passengers-Edit-TAN-AH-KOW" title="in-ms-320-passengers-Edit-TAN-AH-KOW">
  <img src="in-ms-320-passengers-Padam-LIM-MEI-LING.png" width="200" alt="in-ms-320-passengers-Padam-LIM-MEI-LING" title="in-ms-320-passengers-Padam-LIM-MEI-LING">
  <img src="in-ms-320-passengers-Padam-TAN-AH-KOW.png" width="200" alt="in-ms-320-passengers-Padam-TAN-AH-KOW" title="in-ms-320-passengers-Padam-TAN-AH-KOW">
  <img src="in-ms-320-payment-methods-Buang-kad.png" width="200" alt="in-ms-320-payment-methods-Buang-kad" title="in-ms-320-payment-methods-Buang-kad">
  <img src="in-ms-320-profile-Ini-dijana-secara-automatik-ol.png" width="200" alt="in-ms-320-profile-Ini-dijana-secara-automatik-ol" title="in-ms-320-profile-Ini-dijana-secara-automatik-ol">
  <img src="in-ms-320-profile-Ini-dikaitkan-dengan-kaedah-lo.png" width="200" alt="in-ms-320-profile-Ini-dikaitkan-dengan-kaedah-lo" title="in-ms-320-profile-Ini-dikaitkan-dengan-kaedah-lo">
  <img src="in-ms-320-profile-Nilai-ini-tidak-boleh-diubah-.png" width="200" alt="in-ms-320-profile-Nilai-ini-tidak-boleh-diubah-" title="in-ms-320-profile-Nilai-ini-tidak-boleh-diubah-">
  <img src="in-ms-320-purchase-Buka-menu.png" width="200" alt="in-ms-320-purchase-Buka-menu" title="in-ms-320-purchase-Buka-menu">
  <img src="in-ms-320-purchase-Jika-kami-dapatkan-tiket-anda-.png" width="200" alt="in-ms-320-purchase-Jika-kami-dapatkan-tiket-anda-" title="in-ms-320-purchase-Jika-kami-dapatkan-tiket-anda-">
  <img src="in-ms-320-purchase-Pilih-penumpang-disimpan.png" width="200" alt="in-ms-320-purchase-Pilih-penumpang-disimpan" title="in-ms-320-purchase-Pilih-penumpang-disimpan">
  <img src="in-ms-320-purchase-Tarikh-luput-pasport.png" width="200" alt="in-ms-320-purchase-Tarikh-luput-pasport" title="in-ms-320-purchase-Tarikh-luput-pasport">
  <img src="in-ms-320-purchase-confirm-card.png" width="200" alt="in-ms-320-purchase-confirm-card" title="in-ms-320-purchase-confirm-card">
  <img src="in-ms-320-purchase-confirm-wallet.png" width="200" alt="in-ms-320-purchase-confirm-wallet" title="in-ms-320-purchase-confirm-wallet">
  <img src="in-ms-320-schedules-in-SGD-10-80-Tunjukkan-pecahan-.png" width="200" alt="in-ms-320-schedules-in-SGD-10-80-Tunjukkan-pecahan-" title="in-ms-320-schedules-in-SGD-10-80-Tunjukkan-pecahan-">
  <img src="in-ms-320-schedules-in-SGD-12-00-Tunjukkan-pecahan-.png" width="200" alt="in-ms-320-schedules-in-SGD-12-00-Tunjukkan-pecahan-" title="in-ms-320-schedules-in-SGD-12-00-Tunjukkan-pecahan-">
  <img src="in-ms-320-schedules-in-SGD-14-00-Tunjukkan-pecahan-.png" width="200" alt="in-ms-320-schedules-in-SGD-14-00-Tunjukkan-pecahan-" title="in-ms-320-schedules-in-SGD-14-00-Tunjukkan-pecahan-">
  <img src="in-ms-320-schedules-in-Tarikh-perjalanan-22-Disember.png" width="200" alt="in-ms-320-schedules-in-Tarikh-perjalanan-22-Disember" title="in-ms-320-schedules-in-Tarikh-perjalanan-22-Disember">
  <img src="in-ms-320-transactions-Jenis-Transaksi.png" width="200" alt="in-ms-320-transactions-Jenis-Transaksi" title="in-ms-320-transactions-Jenis-Transaksi">
  <img src="in-ms-320-transactions-Julat-tarikh.png" width="200" alt="in-ms-320-transactions-Julat-tarikh" title="in-ms-320-transactions-Julat-tarikh">
  <img src="in-ms-320-withdrawals-Batalkan-pengeluaran.png" width="200" alt="in-ms-320-withdrawals-Batalkan-pengeluaran" title="in-ms-320-withdrawals-Batalkan-pengeluaran">
  <img src="in-ms-320-withdrawals-Buat-Pengeluaran.png" width="200" alt="in-ms-320-withdrawals-Buat-Pengeluaran" title="in-ms-320-withdrawals-Buat-Pengeluaran">
  <img src="in-ms-320-withdrawals-Status.png" width="200" alt="in-ms-320-withdrawals-Status" title="in-ms-320-withdrawals-Status">
</p>

### Staff

<p>
  <img src="staff-ms-320-analysis-19-Disember-2026.png" width="200" alt="staff-ms-320-analysis-19-Disember-2026" title="staff-ms-320-analysis-19-Disember-2026">
  <img src="staff-ms-320-analysis-19-November-2026.png" width="200" alt="staff-ms-320-analysis-19-November-2026" title="staff-ms-320-analysis-19-November-2026">
  <img src="staff-ms-320-analysis-Akaun.png" width="200" alt="staff-ms-320-analysis-Akaun" title="staff-ms-320-analysis-Akaun">
  <img src="staff-ms-320-bookings-other-Batal.png" width="200" alt="staff-ms-320-bookings-other-Batal" title="staff-ms-320-bookings-other-Batal">
  <img src="staff-ms-320-bookings-other-Dedahkan-butiran-untuk-WONG-K-.png" width="200" alt="staff-ms-320-bookings-other-Dedahkan-butiran-untuk-WONG-K-" title="staff-ms-320-bookings-other-Dedahkan-butiran-untuk-WONG-K-">
  <img src="staff-ms-320-bookings-other-Masa-berlepas.png" width="200" alt="staff-ms-320-bookings-other-Masa-berlepas" title="staff-ms-320-bookings-other-Masa-berlepas">
  <img src="staff-ms-320-bookings-other-Pilih-tarikh.png" width="200" alt="staff-ms-320-bookings-other-Pilih-tarikh" title="staff-ms-320-bookings-other-Pilih-tarikh">
  <img src="staff-ms-320-bookings-other-Pulangkan-tiket.png" width="200" alt="staff-ms-320-bookings-other-Pulangkan-tiket" title="staff-ms-320-bookings-other-Pulangkan-tiket">
  <img src="staff-ms-320-bookings-other-Selesaikan-tempahan.png" width="200" alt="staff-ms-320-bookings-other-Selesaikan-tempahan" title="staff-ms-320-bookings-other-Selesaikan-tempahan">
  <img src="staff-ms-320-bookings-other-Susun-mengikut.png" width="200" alt="staff-ms-320-bookings-other-Susun-mengikut" title="staff-ms-320-bookings-other-Susun-mengikut">
  <img src="staff-ms-320-costs-Padam-Festive-promo.png" width="200" alt="staff-ms-320-costs-Padam-Festive-promo" title="staff-ms-320-costs-Padam-Festive-promo">
  <img src="staff-ms-320-costs-Padam-Late-purchase.png" width="200" alt="staff-ms-320-costs-Padam-Late-purchase" title="staff-ms-320-costs-Padam-Late-purchase">
  <img src="staff-ms-320-costs-Padam-Peak-weekend-surcharge.png" width="200" alt="staff-ms-320-costs-Padam-Peak-weekend-surcharge" title="staff-ms-320-costs-Padam-Peak-weekend-surcharge">
  <img src="staff-ms-320-costs-Sunting-Festive-promo-Masa-berlepas.png" width="200" alt="staff-ms-320-costs-Sunting-Festive-promo-Masa-berlepas" title="staff-ms-320-costs-Sunting-Festive-promo-Masa-berlepas">
  <img src="staff-ms-320-costs-Sunting-Festive-promo-Mula-19-Disember-2026.png" width="200" alt="staff-ms-320-costs-Sunting-Festive-promo-Mula-19-Disember-2026" title="staff-ms-320-costs-Sunting-Festive-promo-Mula-19-Disember-2026">
  <img src="staff-ms-320-costs-Sunting-Festive-promo-Mula.png" width="200" alt="staff-ms-320-costs-Sunting-Festive-promo-Mula" title="staff-ms-320-costs-Sunting-Festive-promo-Mula">
  <img src="staff-ms-320-costs-Sunting-Festive-promo-Tamat-18-Januari-2027.png" width="200" alt="staff-ms-320-costs-Sunting-Festive-promo-Tamat-18-Januari-2027" title="staff-ms-320-costs-Sunting-Festive-promo-Tamat-18-Januari-2027">
  <img src="staff-ms-320-costs-Sunting-Festive-promo-Tamat.png" width="200" alt="staff-ms-320-costs-Sunting-Festive-promo-Tamat" title="staff-ms-320-costs-Sunting-Festive-promo-Tamat">
  <img src="staff-ms-320-costs-Sunting-Festive-promo-Tarikh-perjalanan-25-Disember.png" width="200" alt="staff-ms-320-costs-Sunting-Festive-promo-Tarikh-perjalanan-25-Disember" title="staff-ms-320-costs-Sunting-Festive-promo-Tarikh-perjalanan-25-Disember">
  <img src="staff-ms-320-costs-Sunting-Festive-promo.png" width="200" alt="staff-ms-320-costs-Sunting-Festive-promo" title="staff-ms-320-costs-Sunting-Festive-promo">
  <img src="staff-ms-320-costs-Sunting-Late-purchase-Masa-pendahuluan.png" width="200" alt="staff-ms-320-costs-Sunting-Late-purchase-Masa-pendahuluan" title="staff-ms-320-costs-Sunting-Late-purchase-Masa-pendahuluan">
  <img src="staff-ms-320-costs-Sunting-Late-purchase.png" width="200" alt="staff-ms-320-costs-Sunting-Late-purchase" title="staff-ms-320-costs-Sunting-Late-purchase">
  <img src="staff-ms-320-costs-Sunting-Peak-weekend-surcharg-Arah.png" width="200" alt="staff-ms-320-costs-Sunting-Peak-weekend-surcharg-Arah" title="staff-ms-320-costs-Sunting-Peak-weekend-surcharg-Arah">
  <img src="staff-ms-320-costs-Sunting-Peak-weekend-surcharg-Hari-dalam-minggu.png" width="200" alt="staff-ms-320-costs-Sunting-Peak-weekend-surcharg-Hari-dalam-minggu" title="staff-ms-320-costs-Sunting-Peak-weekend-surcharg-Hari-dalam-minggu">
  <img src="staff-ms-320-costs-Sunting-Peak-weekend-surcharg.png" width="200" alt="staff-ms-320-costs-Sunting-Peak-weekend-surcharg" title="staff-ms-320-costs-Sunting-Peak-weekend-surcharg">
  <img src="staff-ms-320-costs-Tambah-polisi.png" width="200" alt="staff-ms-320-costs-Tambah-polisi" title="staff-ms-320-costs-Tambah-polisi">
  <img src="staff-ms-320-costs-Tetingkap-SGT-berakhir.png" width="200" alt="staff-ms-320-costs-Tetingkap-SGT-berakhir" title="staff-ms-320-costs-Tetingkap-SGT-berakhir">
  <img src="staff-ms-320-costs-Tetingkap-SGT-bermula.png" width="200" alt="staff-ms-320-costs-Tetingkap-SGT-bermula" title="staff-ms-320-costs-Tetingkap-SGT-bermula">
  <img src="staff-ms-320-discounts-Cipta-Diskaun.png" width="200" alt="staff-ms-320-discounts-Cipta-Diskaun" title="staff-ms-320-discounts-Cipta-Diskaun">
  <img src="staff-ms-320-discounts-Jenis-Diskaun.png" width="200" alt="staff-ms-320-discounts-Jenis-Diskaun" title="staff-ms-320-discounts-Jenis-Diskaun">
  <img src="staff-ms-320-discounts-Mod-Padanan.png" width="200" alt="staff-ms-320-discounts-Mod-Padanan" title="staff-ms-320-discounts-Mod-Padanan">
  <img src="staff-ms-320-discounts-Padam-Early-bird.png" width="200" alt="staff-ms-320-discounts-Padam-Early-bird" title="staff-ms-320-discounts-Padam-Early-bird">
  <img src="staff-ms-320-discounts-Padam-Staff-weekend.png" width="200" alt="staff-ms-320-discounts-Padam-Staff-weekend" title="staff-ms-320-discounts-Padam-Staff-weekend">
  <img src="staff-ms-320-discounts-Status.png" width="200" alt="staff-ms-320-discounts-Status" title="staff-ms-320-discounts-Status">
  <img src="staff-ms-320-discounts-Sunting-Early-bird-Beli-awal.png" width="200" alt="staff-ms-320-discounts-Sunting-Early-bird-Beli-awal" title="staff-ms-320-discounts-Sunting-Early-bird-Beli-awal">
  <img src="staff-ms-320-discounts-Sunting-Early-bird-Masa-berlepas.png" width="200" alt="staff-ms-320-discounts-Sunting-Early-bird-Masa-berlepas" title="staff-ms-320-discounts-Sunting-Early-bird-Masa-berlepas">
  <img src="staff-ms-320-discounts-Sunting-Early-bird.png" width="200" alt="staff-ms-320-discounts-Sunting-Early-bird" title="staff-ms-320-discounts-Sunting-Early-bird">
  <img src="staff-ms-320-discounts-Sunting-Staff-weekend-Arah.png" width="200" alt="staff-ms-320-discounts-Sunting-Staff-weekend-Arah" title="staff-ms-320-discounts-Sunting-Staff-weekend-Arah">
  <img src="staff-ms-320-discounts-Sunting-Staff-weekend-Hari-dalam-minggu.png" width="200" alt="staff-ms-320-discounts-Sunting-Staff-weekend-Hari-dalam-minggu" title="staff-ms-320-discounts-Sunting-Staff-weekend-Hari-dalam-minggu">
  <img src="staff-ms-320-discounts-Sunting-Staff-weekend-Mula-12-Disember-2026.png" width="200" alt="staff-ms-320-discounts-Sunting-Staff-weekend-Mula-12-Disember-2026" title="staff-ms-320-discounts-Sunting-Staff-weekend-Mula-12-Disember-2026">
  <img src="staff-ms-320-discounts-Sunting-Staff-weekend-Mula.png" width="200" alt="staff-ms-320-discounts-Sunting-Staff-weekend-Mula" title="staff-ms-320-discounts-Sunting-Staff-weekend-Mula">
  <img src="staff-ms-320-discounts-Sunting-Staff-weekend-Tamat-17-Februari-2027.png" width="200" alt="staff-ms-320-discounts-Sunting-Staff-weekend-Tamat-17-Februari-2027" title="staff-ms-320-discounts-Sunting-Staff-weekend-Tamat-17-Februari-2027">
  <img src="staff-ms-320-discounts-Sunting-Staff-weekend-Tamat.png" width="200" alt="staff-ms-320-discounts-Sunting-Staff-weekend-Tamat" title="staff-ms-320-discounts-Sunting-Staff-weekend-Tamat">
  <img src="staff-ms-320-discounts-Sunting-Staff-weekend.png" width="200" alt="staff-ms-320-discounts-Sunting-Staff-weekend" title="staff-ms-320-discounts-Sunting-Staff-weekend">
  <img src="staff-ms-320-fees-Batalkan-yang-dipilih-1-.png" width="200" alt="staff-ms-320-fees-Batalkan-yang-dipilih-1-" title="staff-ms-320-fees-Batalkan-yang-dipilih-1-">
  <img src="staff-ms-320-fees-Hantar-kepada-SEMUA-pengguna.png" width="200" alt="staff-ms-320-fees-Hantar-kepada-SEMUA-pengguna" title="staff-ms-320-fees-Hantar-kepada-SEMUA-pengguna">
  <img src="staff-ms-320-fees-Pengeluaran.png" width="200" alt="staff-ms-320-fees-Pengeluaran" title="staff-ms-320-fees-Pengeluaran">
  <img src="staff-ms-320-fees-Perubahan-akan-datang-yuran-.png" width="200" alt="staff-ms-320-fees-Perubahan-akan-datang-yuran-" title="staff-ms-320-fees-Perubahan-akan-datang-yuran-">
  <img src="staff-ms-320-fees-Sandaran-sahaja.png" width="200" alt="staff-ms-320-fees-Sandaran-sahaja" title="staff-ms-320-fees-Sandaran-sahaja">
  <img src="staff-ms-320-fees-Tambah-perubahan-Pilih-tarikh.png" width="200" alt="staff-ms-320-fees-Tambah-perubahan-Pilih-tarikh" title="staff-ms-320-fees-Tambah-perubahan-Pilih-tarikh">
  <img src="staff-ms-320-fees-Tambah-perubahan-fee-add-Deposit.png" width="200" alt="staff-ms-320-fees-Tambah-perubahan-fee-add-Deposit" title="staff-ms-320-fees-Tambah-perubahan-fee-add-Deposit">
  <img src="staff-ms-320-fees-Tambah-perubahan-fee-add-Termination.png" width="200" alt="staff-ms-320-fees-Tambah-perubahan-fee-add-Termination" title="staff-ms-320-fees-Tambah-perubahan-fee-add-Termination">
  <img src="staff-ms-320-fees-Tambah-perubahan.png" width="200" alt="staff-ms-320-fees-Tambah-perubahan" title="staff-ms-320-fees-Tambah-perubahan">
  <img src="staff-ms-320-partners-1-November-2026.png" width="200" alt="staff-ms-320-partners-1-November-2026" title="staff-ms-320-partners-1-November-2026">
  <img src="staff-ms-320-partners-30-November-2026.png" width="200" alt="staff-ms-320-partners-30-November-2026" title="staff-ms-320-partners-30-November-2026">
  <img src="staff-ms-320-partners-Nyah-tag-northstar-sebagai-rak.png" width="200" alt="staff-ms-320-partners-Nyah-tag-northstar-sebagai-rak" title="staff-ms-320-partners-Nyah-tag-northstar-sebagai-rak">
  <img src="staff-ms-320-partners-Nyah-tag-staff-siti-sebagai-ra.png" width="200" alt="staff-ms-320-partners-Nyah-tag-staff-siti-sebagai-ra" title="staff-ms-320-partners-Nyah-tag-staff-siti-sebagai-ra">
  <img src="staff-ms-320-purchase-staff-Buka-menu.png" width="200" alt="staff-ms-320-purchase-staff-Buka-menu" title="staff-ms-320-purchase-staff-Buka-menu">
  <img src="staff-ms-320-purchase-staff-Jika-kami-dapatkan-tiket-anda-.png" width="200" alt="staff-ms-320-purchase-staff-Jika-kami-dapatkan-tiket-anda-" title="staff-ms-320-purchase-staff-Jika-kami-dapatkan-tiket-anda-">
  <img src="staff-ms-320-purchase-staff-Pilih-penumpang-disimpan.png" width="200" alt="staff-ms-320-purchase-staff-Pilih-penumpang-disimpan" title="staff-ms-320-purchase-staff-Pilih-penumpang-disimpan">
  <img src="staff-ms-320-purchase-staff-Tarikh-luput-pasport.png" width="200" alt="staff-ms-320-purchase-staff-Tarikh-luput-pasport" title="staff-ms-320-purchase-staff-Tarikh-luput-pasport">
  <img src="staff-ms-320-purchase-staff-confirm-card.png" width="200" alt="staff-ms-320-purchase-staff-confirm-card" title="staff-ms-320-purchase-staff-confirm-card">
  <img src="staff-ms-320-purchase-staff-confirm-wallet.png" width="200" alt="staff-ms-320-purchase-staff-confirm-wallet" title="staff-ms-320-purchase-staff-confirm-wallet">
  <img src="staff-ms-320-stats-Urus-pencapaian-19-Disember-2026.png" width="200" alt="staff-ms-320-stats-Urus-pencapaian-19-Disember-2026" title="staff-ms-320-stats-Urus-pencapaian-19-Disember-2026">
  <img src="staff-ms-320-stats-Urus-pencapaian.png" width="200" alt="staff-ms-320-stats-Urus-pencapaian" title="staff-ms-320-stats-Urus-pencapaian">
  <img src="staff-ms-320-user-detail-Buang-tag-frequent-traveller.png" width="200" alt="staff-ms-320-user-detail-Buang-tag-frequent-traveller" title="staff-ms-320-user-detail-Buang-tag-frequent-traveller">
  <img src="staff-ms-320-user-detail-Dedahkan-butiran.png" width="200" alt="staff-ms-320-user-detail-Dedahkan-butiran" title="staff-ms-320-user-detail-Dedahkan-butiran">
  <img src="staff-ms-320-user-detail-Padam-akaun.png" width="200" alt="staff-ms-320-user-detail-Padam-akaun" title="staff-ms-320-user-detail-Padam-akaun">
  <img src="staff-ms-320-user-detail-Tambah-tag.png" width="200" alt="staff-ms-320-user-detail-Tambah-tag" title="staff-ms-320-user-detail-Tambah-tag">
  <img src="staff-ms-320-wallet-detail-staff-Beri-Kredit-Promosi.png" width="200" alt="staff-ms-320-wallet-detail-staff-Beri-Kredit-Promosi" title="staff-ms-320-wallet-detail-staff-Beri-Kredit-Promosi">
  <img src="staff-ms-320-wallet-detail-staff-Tambah-Baki-Boleh-Guna.png" width="200" alt="staff-ms-320-wallet-detail-staff-Tambah-Baki-Boleh-Guna" title="staff-ms-320-wallet-detail-staff-Tambah-Baki-Boleh-Guna">
  <img src="staff-ms-320-wallet-detail-staff-Tolak-Baki-Boleh-Guna.png" width="200" alt="staff-ms-320-wallet-detail-staff-Tolak-Baki-Boleh-Guna" title="staff-ms-320-wallet-detail-staff-Tolak-Baki-Boleh-Guna">
  <img src="staff-ms-320-withdrawal-detail-staff-Sesuaikan-sekarang.png" width="200" alt="staff-ms-320-withdrawal-detail-staff-Sesuaikan-sekarang" title="staff-ms-320-withdrawal-detail-staff-Sesuaikan-sekarang">
</p>

## Bahasa Melayu · 390px

### Signed out

<p>
  <img src="out-ms-390-card-updated-Bahasa.png" width="200" alt="out-ms-390-card-updated-Bahasa" title="out-ms-390-card-updated-Bahasa">
  <img src="out-ms-390-landing-19-Disember-2026.png" width="200" alt="out-ms-390-landing-19-Disember-2026" title="out-ms-390-landing-19-Disember-2026">
</p>

### New user (no account yet)

<p>
  <img src="new-ms-390-register-Buka-menu.png" width="200" alt="new-ms-390-register-Buka-menu" title="new-ms-390-register-Buka-menu">
</p>

### Signed in (customer)

<p>
  <img src="in-ms-390-booking-detail-Akaun.png" width="200" alt="in-ms-390-booking-detail-Akaun" title="in-ms-390-booking-detail-Akaun">
  <img src="in-ms-390-booking-detail-Batal.png" width="200" alt="in-ms-390-booking-detail-Batal" title="in-ms-390-booking-detail-Batal">
  <img src="in-ms-390-booking-detail-Kedudukan-anda-dikemas-kini-ap.png" width="200" alt="in-ms-390-booking-detail-Kedudukan-anda-dikemas-kini-ap" title="in-ms-390-booking-detail-Kedudukan-anda-dikemas-kini-ap">
  <img src="in-ms-390-bookings-Halaman-1-daripada-2.png" width="200" alt="in-ms-390-bookings-Halaman-1-daripada-2" title="in-ms-390-bookings-Halaman-1-daripada-2">
  <img src="in-ms-390-bookings-Masa-berlepas.png" width="200" alt="in-ms-390-bookings-Masa-berlepas" title="in-ms-390-bookings-Masa-berlepas">
  <img src="in-ms-390-bookings-Pilih-tarikh.png" width="200" alt="in-ms-390-bookings-Pilih-tarikh" title="in-ms-390-bookings-Pilih-tarikh">
  <img src="in-ms-390-bookings-Pulangkan-tiket.png" width="200" alt="in-ms-390-bookings-Pulangkan-tiket" title="in-ms-390-bookings-Pulangkan-tiket">
  <img src="in-ms-390-bookings-Susun-mengikut.png" width="200" alt="in-ms-390-bookings-Susun-mengikut" title="in-ms-390-bookings-Susun-mengikut">
  <img src="in-ms-390-deposit-Jumlah-deposit.png" width="200" alt="in-ms-390-deposit-Jumlah-deposit" title="in-ms-390-deposit-Jumlah-deposit">
  <img src="in-ms-390-landing-in-19-Disember-2026.png" width="200" alt="in-ms-390-landing-in-19-Disember-2026" title="in-ms-390-landing-in-19-Disember-2026">
  <img src="in-ms-390-passengers-Cipta-Penumpang-Tarikh-luput-pasport.png" width="200" alt="in-ms-390-passengers-Cipta-Penumpang-Tarikh-luput-pasport" title="in-ms-390-passengers-Cipta-Penumpang-Tarikh-luput-pasport">
  <img src="in-ms-390-passengers-Cipta-Penumpang.png" width="200" alt="in-ms-390-passengers-Cipta-Penumpang" title="in-ms-390-passengers-Cipta-Penumpang">
  <img src="in-ms-390-passengers-Edit-LIM-MEI-LING-2-Januari-2030.png" width="200" alt="in-ms-390-passengers-Edit-LIM-MEI-LING-2-Januari-2030" title="in-ms-390-passengers-Edit-LIM-MEI-LING-2-Januari-2030">
  <img src="in-ms-390-passengers-Edit-LIM-MEI-LING.png" width="200" alt="in-ms-390-passengers-Edit-LIM-MEI-LING" title="in-ms-390-passengers-Edit-LIM-MEI-LING">
  <img src="in-ms-390-passengers-Edit-TAN-AH-KOW-14-Ogos-2031.png" width="200" alt="in-ms-390-passengers-Edit-TAN-AH-KOW-14-Ogos-2031" title="in-ms-390-passengers-Edit-TAN-AH-KOW-14-Ogos-2031">
  <img src="in-ms-390-passengers-Edit-TAN-AH-KOW.png" width="200" alt="in-ms-390-passengers-Edit-TAN-AH-KOW" title="in-ms-390-passengers-Edit-TAN-AH-KOW">
  <img src="in-ms-390-passengers-Padam-LIM-MEI-LING.png" width="200" alt="in-ms-390-passengers-Padam-LIM-MEI-LING" title="in-ms-390-passengers-Padam-LIM-MEI-LING">
  <img src="in-ms-390-passengers-Padam-TAN-AH-KOW.png" width="200" alt="in-ms-390-passengers-Padam-TAN-AH-KOW" title="in-ms-390-passengers-Padam-TAN-AH-KOW">
  <img src="in-ms-390-payment-methods-Buang-kad.png" width="200" alt="in-ms-390-payment-methods-Buang-kad" title="in-ms-390-payment-methods-Buang-kad">
  <img src="in-ms-390-profile-Ini-dijana-secara-automatik-ol.png" width="200" alt="in-ms-390-profile-Ini-dijana-secara-automatik-ol" title="in-ms-390-profile-Ini-dijana-secara-automatik-ol">
  <img src="in-ms-390-profile-Ini-dikaitkan-dengan-kaedah-lo.png" width="200" alt="in-ms-390-profile-Ini-dikaitkan-dengan-kaedah-lo" title="in-ms-390-profile-Ini-dikaitkan-dengan-kaedah-lo">
  <img src="in-ms-390-profile-Nilai-ini-tidak-boleh-diubah-.png" width="200" alt="in-ms-390-profile-Nilai-ini-tidak-boleh-diubah-" title="in-ms-390-profile-Nilai-ini-tidak-boleh-diubah-">
  <img src="in-ms-390-purchase-Buka-menu.png" width="200" alt="in-ms-390-purchase-Buka-menu" title="in-ms-390-purchase-Buka-menu">
  <img src="in-ms-390-purchase-Jika-kami-dapatkan-tiket-anda-.png" width="200" alt="in-ms-390-purchase-Jika-kami-dapatkan-tiket-anda-" title="in-ms-390-purchase-Jika-kami-dapatkan-tiket-anda-">
  <img src="in-ms-390-purchase-Pilih-penumpang-disimpan.png" width="200" alt="in-ms-390-purchase-Pilih-penumpang-disimpan" title="in-ms-390-purchase-Pilih-penumpang-disimpan">
  <img src="in-ms-390-purchase-Tarikh-luput-pasport.png" width="200" alt="in-ms-390-purchase-Tarikh-luput-pasport" title="in-ms-390-purchase-Tarikh-luput-pasport">
  <img src="in-ms-390-purchase-confirm-card.png" width="200" alt="in-ms-390-purchase-confirm-card" title="in-ms-390-purchase-confirm-card">
  <img src="in-ms-390-purchase-confirm-wallet.png" width="200" alt="in-ms-390-purchase-confirm-wallet" title="in-ms-390-purchase-confirm-wallet">
  <img src="in-ms-390-schedules-in-SGD-10-80-Tunjukkan-pecahan-.png" width="200" alt="in-ms-390-schedules-in-SGD-10-80-Tunjukkan-pecahan-" title="in-ms-390-schedules-in-SGD-10-80-Tunjukkan-pecahan-">
  <img src="in-ms-390-schedules-in-SGD-12-00-Tunjukkan-pecahan-.png" width="200" alt="in-ms-390-schedules-in-SGD-12-00-Tunjukkan-pecahan-" title="in-ms-390-schedules-in-SGD-12-00-Tunjukkan-pecahan-">
  <img src="in-ms-390-schedules-in-SGD-14-00-Tunjukkan-pecahan-.png" width="200" alt="in-ms-390-schedules-in-SGD-14-00-Tunjukkan-pecahan-" title="in-ms-390-schedules-in-SGD-14-00-Tunjukkan-pecahan-">
  <img src="in-ms-390-schedules-in-Tarikh-perjalanan-22-Disember.png" width="200" alt="in-ms-390-schedules-in-Tarikh-perjalanan-22-Disember" title="in-ms-390-schedules-in-Tarikh-perjalanan-22-Disember">
  <img src="in-ms-390-transactions-Jenis-Transaksi.png" width="200" alt="in-ms-390-transactions-Jenis-Transaksi" title="in-ms-390-transactions-Jenis-Transaksi">
  <img src="in-ms-390-transactions-Julat-tarikh.png" width="200" alt="in-ms-390-transactions-Julat-tarikh" title="in-ms-390-transactions-Julat-tarikh">
  <img src="in-ms-390-withdrawals-Batalkan-pengeluaran.png" width="200" alt="in-ms-390-withdrawals-Batalkan-pengeluaran" title="in-ms-390-withdrawals-Batalkan-pengeluaran">
  <img src="in-ms-390-withdrawals-Buat-Pengeluaran.png" width="200" alt="in-ms-390-withdrawals-Buat-Pengeluaran" title="in-ms-390-withdrawals-Buat-Pengeluaran">
  <img src="in-ms-390-withdrawals-Status.png" width="200" alt="in-ms-390-withdrawals-Status" title="in-ms-390-withdrawals-Status">
</p>

### Staff

<p>
  <img src="staff-ms-390-analysis-19-Disember-2026.png" width="200" alt="staff-ms-390-analysis-19-Disember-2026" title="staff-ms-390-analysis-19-Disember-2026">
  <img src="staff-ms-390-analysis-19-November-2026.png" width="200" alt="staff-ms-390-analysis-19-November-2026" title="staff-ms-390-analysis-19-November-2026">
  <img src="staff-ms-390-analysis-Akaun.png" width="200" alt="staff-ms-390-analysis-Akaun" title="staff-ms-390-analysis-Akaun">
  <img src="staff-ms-390-bookings-other-Batal.png" width="200" alt="staff-ms-390-bookings-other-Batal" title="staff-ms-390-bookings-other-Batal">
  <img src="staff-ms-390-bookings-other-Dedahkan-butiran-untuk-WONG-K-.png" width="200" alt="staff-ms-390-bookings-other-Dedahkan-butiran-untuk-WONG-K-" title="staff-ms-390-bookings-other-Dedahkan-butiran-untuk-WONG-K-">
  <img src="staff-ms-390-bookings-other-Masa-berlepas.png" width="200" alt="staff-ms-390-bookings-other-Masa-berlepas" title="staff-ms-390-bookings-other-Masa-berlepas">
  <img src="staff-ms-390-bookings-other-Pilih-tarikh.png" width="200" alt="staff-ms-390-bookings-other-Pilih-tarikh" title="staff-ms-390-bookings-other-Pilih-tarikh">
  <img src="staff-ms-390-bookings-other-Pulangkan-tiket.png" width="200" alt="staff-ms-390-bookings-other-Pulangkan-tiket" title="staff-ms-390-bookings-other-Pulangkan-tiket">
  <img src="staff-ms-390-bookings-other-Selesaikan-tempahan.png" width="200" alt="staff-ms-390-bookings-other-Selesaikan-tempahan" title="staff-ms-390-bookings-other-Selesaikan-tempahan">
  <img src="staff-ms-390-bookings-other-Susun-mengikut.png" width="200" alt="staff-ms-390-bookings-other-Susun-mengikut" title="staff-ms-390-bookings-other-Susun-mengikut">
  <img src="staff-ms-390-costs-Padam-Festive-promo.png" width="200" alt="staff-ms-390-costs-Padam-Festive-promo" title="staff-ms-390-costs-Padam-Festive-promo">
  <img src="staff-ms-390-costs-Padam-Late-purchase.png" width="200" alt="staff-ms-390-costs-Padam-Late-purchase" title="staff-ms-390-costs-Padam-Late-purchase">
  <img src="staff-ms-390-costs-Padam-Peak-weekend-surcharge.png" width="200" alt="staff-ms-390-costs-Padam-Peak-weekend-surcharge" title="staff-ms-390-costs-Padam-Peak-weekend-surcharge">
  <img src="staff-ms-390-costs-Sunting-Festive-promo-Masa-berlepas.png" width="200" alt="staff-ms-390-costs-Sunting-Festive-promo-Masa-berlepas" title="staff-ms-390-costs-Sunting-Festive-promo-Masa-berlepas">
  <img src="staff-ms-390-costs-Sunting-Festive-promo-Mula-19-Disember-2026.png" width="200" alt="staff-ms-390-costs-Sunting-Festive-promo-Mula-19-Disember-2026" title="staff-ms-390-costs-Sunting-Festive-promo-Mula-19-Disember-2026">
  <img src="staff-ms-390-costs-Sunting-Festive-promo-Mula.png" width="200" alt="staff-ms-390-costs-Sunting-Festive-promo-Mula" title="staff-ms-390-costs-Sunting-Festive-promo-Mula">
  <img src="staff-ms-390-costs-Sunting-Festive-promo-Tamat-18-Januari-2027.png" width="200" alt="staff-ms-390-costs-Sunting-Festive-promo-Tamat-18-Januari-2027" title="staff-ms-390-costs-Sunting-Festive-promo-Tamat-18-Januari-2027">
  <img src="staff-ms-390-costs-Sunting-Festive-promo-Tamat.png" width="200" alt="staff-ms-390-costs-Sunting-Festive-promo-Tamat" title="staff-ms-390-costs-Sunting-Festive-promo-Tamat">
  <img src="staff-ms-390-costs-Sunting-Festive-promo-Tarikh-perjalanan-25-Disember.png" width="200" alt="staff-ms-390-costs-Sunting-Festive-promo-Tarikh-perjalanan-25-Disember" title="staff-ms-390-costs-Sunting-Festive-promo-Tarikh-perjalanan-25-Disember">
  <img src="staff-ms-390-costs-Sunting-Festive-promo.png" width="200" alt="staff-ms-390-costs-Sunting-Festive-promo" title="staff-ms-390-costs-Sunting-Festive-promo">
  <img src="staff-ms-390-costs-Sunting-Late-purchase-Masa-pendahuluan.png" width="200" alt="staff-ms-390-costs-Sunting-Late-purchase-Masa-pendahuluan" title="staff-ms-390-costs-Sunting-Late-purchase-Masa-pendahuluan">
  <img src="staff-ms-390-costs-Sunting-Late-purchase.png" width="200" alt="staff-ms-390-costs-Sunting-Late-purchase" title="staff-ms-390-costs-Sunting-Late-purchase">
  <img src="staff-ms-390-costs-Sunting-Peak-weekend-surcharg-Arah.png" width="200" alt="staff-ms-390-costs-Sunting-Peak-weekend-surcharg-Arah" title="staff-ms-390-costs-Sunting-Peak-weekend-surcharg-Arah">
  <img src="staff-ms-390-costs-Sunting-Peak-weekend-surcharg-Hari-dalam-minggu.png" width="200" alt="staff-ms-390-costs-Sunting-Peak-weekend-surcharg-Hari-dalam-minggu" title="staff-ms-390-costs-Sunting-Peak-weekend-surcharg-Hari-dalam-minggu">
  <img src="staff-ms-390-costs-Sunting-Peak-weekend-surcharg.png" width="200" alt="staff-ms-390-costs-Sunting-Peak-weekend-surcharg" title="staff-ms-390-costs-Sunting-Peak-weekend-surcharg">
  <img src="staff-ms-390-costs-Tambah-polisi.png" width="200" alt="staff-ms-390-costs-Tambah-polisi" title="staff-ms-390-costs-Tambah-polisi">
  <img src="staff-ms-390-costs-Tetingkap-SGT-berakhir.png" width="200" alt="staff-ms-390-costs-Tetingkap-SGT-berakhir" title="staff-ms-390-costs-Tetingkap-SGT-berakhir">
  <img src="staff-ms-390-costs-Tetingkap-SGT-bermula.png" width="200" alt="staff-ms-390-costs-Tetingkap-SGT-bermula" title="staff-ms-390-costs-Tetingkap-SGT-bermula">
  <img src="staff-ms-390-discounts-Cipta-Diskaun.png" width="200" alt="staff-ms-390-discounts-Cipta-Diskaun" title="staff-ms-390-discounts-Cipta-Diskaun">
  <img src="staff-ms-390-discounts-Jenis-Diskaun.png" width="200" alt="staff-ms-390-discounts-Jenis-Diskaun" title="staff-ms-390-discounts-Jenis-Diskaun">
  <img src="staff-ms-390-discounts-Mod-Padanan.png" width="200" alt="staff-ms-390-discounts-Mod-Padanan" title="staff-ms-390-discounts-Mod-Padanan">
  <img src="staff-ms-390-discounts-Padam-Early-bird.png" width="200" alt="staff-ms-390-discounts-Padam-Early-bird" title="staff-ms-390-discounts-Padam-Early-bird">
  <img src="staff-ms-390-discounts-Padam-Staff-weekend.png" width="200" alt="staff-ms-390-discounts-Padam-Staff-weekend" title="staff-ms-390-discounts-Padam-Staff-weekend">
  <img src="staff-ms-390-discounts-Status.png" width="200" alt="staff-ms-390-discounts-Status" title="staff-ms-390-discounts-Status">
  <img src="staff-ms-390-discounts-Sunting-Early-bird-Beli-awal.png" width="200" alt="staff-ms-390-discounts-Sunting-Early-bird-Beli-awal" title="staff-ms-390-discounts-Sunting-Early-bird-Beli-awal">
  <img src="staff-ms-390-discounts-Sunting-Early-bird-Masa-berlepas.png" width="200" alt="staff-ms-390-discounts-Sunting-Early-bird-Masa-berlepas" title="staff-ms-390-discounts-Sunting-Early-bird-Masa-berlepas">
  <img src="staff-ms-390-discounts-Sunting-Early-bird.png" width="200" alt="staff-ms-390-discounts-Sunting-Early-bird" title="staff-ms-390-discounts-Sunting-Early-bird">
  <img src="staff-ms-390-discounts-Sunting-Staff-weekend-Arah.png" width="200" alt="staff-ms-390-discounts-Sunting-Staff-weekend-Arah" title="staff-ms-390-discounts-Sunting-Staff-weekend-Arah">
  <img src="staff-ms-390-discounts-Sunting-Staff-weekend-Hari-dalam-minggu.png" width="200" alt="staff-ms-390-discounts-Sunting-Staff-weekend-Hari-dalam-minggu" title="staff-ms-390-discounts-Sunting-Staff-weekend-Hari-dalam-minggu">
  <img src="staff-ms-390-discounts-Sunting-Staff-weekend-Mula-12-Disember-2026.png" width="200" alt="staff-ms-390-discounts-Sunting-Staff-weekend-Mula-12-Disember-2026" title="staff-ms-390-discounts-Sunting-Staff-weekend-Mula-12-Disember-2026">
  <img src="staff-ms-390-discounts-Sunting-Staff-weekend-Mula.png" width="200" alt="staff-ms-390-discounts-Sunting-Staff-weekend-Mula" title="staff-ms-390-discounts-Sunting-Staff-weekend-Mula">
  <img src="staff-ms-390-discounts-Sunting-Staff-weekend-Tamat-17-Februari-2027.png" width="200" alt="staff-ms-390-discounts-Sunting-Staff-weekend-Tamat-17-Februari-2027" title="staff-ms-390-discounts-Sunting-Staff-weekend-Tamat-17-Februari-2027">
  <img src="staff-ms-390-discounts-Sunting-Staff-weekend-Tamat.png" width="200" alt="staff-ms-390-discounts-Sunting-Staff-weekend-Tamat" title="staff-ms-390-discounts-Sunting-Staff-weekend-Tamat">
  <img src="staff-ms-390-discounts-Sunting-Staff-weekend.png" width="200" alt="staff-ms-390-discounts-Sunting-Staff-weekend" title="staff-ms-390-discounts-Sunting-Staff-weekend">
  <img src="staff-ms-390-fees-Batalkan-yang-dipilih-1-.png" width="200" alt="staff-ms-390-fees-Batalkan-yang-dipilih-1-" title="staff-ms-390-fees-Batalkan-yang-dipilih-1-">
  <img src="staff-ms-390-fees-Hantar-kepada-SEMUA-pengguna.png" width="200" alt="staff-ms-390-fees-Hantar-kepada-SEMUA-pengguna" title="staff-ms-390-fees-Hantar-kepada-SEMUA-pengguna">
  <img src="staff-ms-390-fees-Pengeluaran.png" width="200" alt="staff-ms-390-fees-Pengeluaran" title="staff-ms-390-fees-Pengeluaran">
  <img src="staff-ms-390-fees-Perubahan-akan-datang-yuran-.png" width="200" alt="staff-ms-390-fees-Perubahan-akan-datang-yuran-" title="staff-ms-390-fees-Perubahan-akan-datang-yuran-">
  <img src="staff-ms-390-fees-Sandaran-sahaja.png" width="200" alt="staff-ms-390-fees-Sandaran-sahaja" title="staff-ms-390-fees-Sandaran-sahaja">
  <img src="staff-ms-390-fees-Tambah-perubahan-Pilih-tarikh.png" width="200" alt="staff-ms-390-fees-Tambah-perubahan-Pilih-tarikh" title="staff-ms-390-fees-Tambah-perubahan-Pilih-tarikh">
  <img src="staff-ms-390-fees-Tambah-perubahan-fee-add-Deposit.png" width="200" alt="staff-ms-390-fees-Tambah-perubahan-fee-add-Deposit" title="staff-ms-390-fees-Tambah-perubahan-fee-add-Deposit">
  <img src="staff-ms-390-fees-Tambah-perubahan-fee-add-Termination.png" width="200" alt="staff-ms-390-fees-Tambah-perubahan-fee-add-Termination" title="staff-ms-390-fees-Tambah-perubahan-fee-add-Termination">
  <img src="staff-ms-390-fees-Tambah-perubahan.png" width="200" alt="staff-ms-390-fees-Tambah-perubahan" title="staff-ms-390-fees-Tambah-perubahan">
  <img src="staff-ms-390-partners-1-November-2026.png" width="200" alt="staff-ms-390-partners-1-November-2026" title="staff-ms-390-partners-1-November-2026">
  <img src="staff-ms-390-partners-30-November-2026.png" width="200" alt="staff-ms-390-partners-30-November-2026" title="staff-ms-390-partners-30-November-2026">
  <img src="staff-ms-390-partners-Nyah-tag-northstar-sebagai-rak.png" width="200" alt="staff-ms-390-partners-Nyah-tag-northstar-sebagai-rak" title="staff-ms-390-partners-Nyah-tag-northstar-sebagai-rak">
  <img src="staff-ms-390-partners-Nyah-tag-staff-siti-sebagai-ra.png" width="200" alt="staff-ms-390-partners-Nyah-tag-staff-siti-sebagai-ra" title="staff-ms-390-partners-Nyah-tag-staff-siti-sebagai-ra">
  <img src="staff-ms-390-purchase-staff-Buka-menu.png" width="200" alt="staff-ms-390-purchase-staff-Buka-menu" title="staff-ms-390-purchase-staff-Buka-menu">
  <img src="staff-ms-390-purchase-staff-Jika-kami-dapatkan-tiket-anda-.png" width="200" alt="staff-ms-390-purchase-staff-Jika-kami-dapatkan-tiket-anda-" title="staff-ms-390-purchase-staff-Jika-kami-dapatkan-tiket-anda-">
  <img src="staff-ms-390-purchase-staff-Pilih-penumpang-disimpan.png" width="200" alt="staff-ms-390-purchase-staff-Pilih-penumpang-disimpan" title="staff-ms-390-purchase-staff-Pilih-penumpang-disimpan">
  <img src="staff-ms-390-purchase-staff-Tarikh-luput-pasport.png" width="200" alt="staff-ms-390-purchase-staff-Tarikh-luput-pasport" title="staff-ms-390-purchase-staff-Tarikh-luput-pasport">
  <img src="staff-ms-390-purchase-staff-confirm-card.png" width="200" alt="staff-ms-390-purchase-staff-confirm-card" title="staff-ms-390-purchase-staff-confirm-card">
  <img src="staff-ms-390-purchase-staff-confirm-wallet.png" width="200" alt="staff-ms-390-purchase-staff-confirm-wallet" title="staff-ms-390-purchase-staff-confirm-wallet">
  <img src="staff-ms-390-stats-Urus-pencapaian-19-Disember-2026.png" width="200" alt="staff-ms-390-stats-Urus-pencapaian-19-Disember-2026" title="staff-ms-390-stats-Urus-pencapaian-19-Disember-2026">
  <img src="staff-ms-390-stats-Urus-pencapaian.png" width="200" alt="staff-ms-390-stats-Urus-pencapaian" title="staff-ms-390-stats-Urus-pencapaian">
  <img src="staff-ms-390-user-detail-Buang-tag-frequent-traveller.png" width="200" alt="staff-ms-390-user-detail-Buang-tag-frequent-traveller" title="staff-ms-390-user-detail-Buang-tag-frequent-traveller">
  <img src="staff-ms-390-user-detail-Dedahkan-butiran.png" width="200" alt="staff-ms-390-user-detail-Dedahkan-butiran" title="staff-ms-390-user-detail-Dedahkan-butiran">
  <img src="staff-ms-390-user-detail-Padam-akaun.png" width="200" alt="staff-ms-390-user-detail-Padam-akaun" title="staff-ms-390-user-detail-Padam-akaun">
  <img src="staff-ms-390-user-detail-Tambah-tag.png" width="200" alt="staff-ms-390-user-detail-Tambah-tag" title="staff-ms-390-user-detail-Tambah-tag">
  <img src="staff-ms-390-wallet-detail-staff-Beri-Kredit-Promosi.png" width="200" alt="staff-ms-390-wallet-detail-staff-Beri-Kredit-Promosi" title="staff-ms-390-wallet-detail-staff-Beri-Kredit-Promosi">
  <img src="staff-ms-390-wallet-detail-staff-Tambah-Baki-Boleh-Guna.png" width="200" alt="staff-ms-390-wallet-detail-staff-Tambah-Baki-Boleh-Guna" title="staff-ms-390-wallet-detail-staff-Tambah-Baki-Boleh-Guna">
  <img src="staff-ms-390-wallet-detail-staff-Tolak-Baki-Boleh-Guna.png" width="200" alt="staff-ms-390-wallet-detail-staff-Tolak-Baki-Boleh-Guna" title="staff-ms-390-wallet-detail-staff-Tolak-Baki-Boleh-Guna">
  <img src="staff-ms-390-withdrawal-detail-staff-Sesuaikan-sekarang.png" width="200" alt="staff-ms-390-withdrawal-detail-staff-Sesuaikan-sekarang" title="staff-ms-390-withdrawal-detail-staff-Sesuaikan-sekarang">
</p>
