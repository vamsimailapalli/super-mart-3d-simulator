import React, { useState } from 'react';
import {
  AlertCircle,
  CloudRain,
  PackageCheck,
  RefreshCw,
  Smile,
  Sun,
  Tag,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { getProductById, PRODUCT_CATALOG } from '../game/ProductInventory';
import { summarizeExpiryInventory } from '../game/ExpiryManager';
import { getEffectiveProductPrice } from '../game/PricingSystem';
import { OfferType, TimeOfDay, WeatherCondition } from '../state/gameTypes';
import { STORE_ANNOUNCEMENTS, voiceAnnouncements } from '../game/VoiceAnnouncements';

type TabId = 'inventory' | 'pricing' | 'satisfaction' | 'environment';

export const ManagementDashboard: React.FC = () => {
  const open = useGameStore((s) => s.managementModalOpen);
  const setOpen = useGameStore((s) => s.setManagementModalOpen);
  const shelves = useGameStore((s) => s.shelves);
  const offerRules = useGameStore((s) => s.offerRules);
  const satisfaction = useGameStore((s) => s.satisfaction);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const restockShelfByEmployee = useGameStore((s) => s.restockShelfByEmployee);
  const removeExpiredByEmployee = useGameStore((s) => s.removeExpiredByEmployee);
  const updateProductOffer = useGameStore((s) => s.updateProductOffer);
  const setTimeOfDay = useGameStore((s) => s.setTimeOfDay);
  const setWeather = useGameStore((s) => s.setWeather);
  const autoWeatherCycle = useGameStore((s) => s.autoWeatherCycle);
  const setAutoWeatherCycle = useGameStore((s) => s.setAutoWeatherCycle);
  const autoDayNightCycle = useGameStore((s) => s.autoDayNightCycle);
  const setAutoDayNightCycle = useGameStore((s) => s.setAutoDayNightCycle);
  const pushToast = useGameStore((s) => s.pushToast);

  const [tab, setTab] = useState<TabId>('inventory');

  if (!open) return null;

  const expiryStats = summarizeExpiryInventory(shelves);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 52,
        background: 'rgba(5, 8, 15, 0.62)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
      onClick={() => setOpen(false)}
    >
      <div
        className="ios-glass ios-card anim-spring-in"
        style={{
          width: 'min(740px, 96vw)',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          padding: 22,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: 19, fontWeight: 800 }}>SUPER MART Operations Dashboard</h2>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              Inventory & Expiry • Dynamic Pricing • Customer Satisfaction • Day/Night & Weather
            </div>
          </div>
          <button
            className="ios-btn ios-pill"
            onClick={() => setOpen(false)}
            style={{ width: 32, height: 32, background: 'rgba(255,255,255,0.1)', color: '#fff' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {[
            { id: 'inventory' as TabId, label: 'Inventory & Expiry', icon: PackageCheck },
            { id: 'pricing' as TabId, label: 'Dynamic Pricing & Offers', icon: Tag },
            { id: 'satisfaction' as TabId, label: `Satisfaction (${satisfaction.overallScore}%)`, icon: Smile },
            { id: 'environment' as TabId, label: 'Time, Weather & PA', icon: Sun },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                className="ios-btn ios-pill"
                onClick={() => setTab(t.id)}
                style={{
                  padding: '8px 14px',
                  fontSize: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  background: active ? '#10b981' : 'rgba(255,255,255,0.08)',
                  color: '#fff',
                }}
              >
                <Icon size={14} />
                {t.label}
              </button>
            );
          })}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', paddingRight: 4 }}>
          {/* TAB 1: INVENTORY & EXPIRY */}
          {tab === 'inventory' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {[
                  { label: 'Fresh Batches', val: expiryStats.freshCount, color: '#34d399' },
                  { label: 'Nearing Expiry', val: expiryStats.nearingCount, color: '#fbbf24' },
                  { label: 'Expired Flagged', val: expiryStats.expiredCount, color: '#f87171' },
                  { label: 'Low Stock (<5)', val: expiryStats.lowStockCount, color: '#38bdf8' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    style={{
                      padding: 10,
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.06)',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: 20, fontWeight: 800, color: stat.color }}>{stat.val}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{stat.label}</div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {shelves.map((sh) => {
                  const prod = getProductById(sh.productId);
                  if (!prod) return null;
                  const isExp = sh.expiryStatus === 'expired';
                  const isNear = sh.expiryStatus === 'nearing_expiry';
                  return (
                    <div
                      key={sh.instanceId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '8px 12px',
                        borderRadius: 12,
                        background: isExp
                          ? 'rgba(239,68,68,0.14)'
                          : isNear
                            ? 'rgba(245,158,11,0.12)'
                            : 'rgba(255,255,255,0.05)',
                        fontSize: 12,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700 }}>
                          {prod.name}{' '}
                          <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                            ({prod.departmentLabel})
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          Stock: <strong>{sh.stock}/{sh.maxStock}</strong> • MFG: {sh.mfgDate} • EXP: {sh.expiryDate}{' '}
                          •{' '}
                          <span
                            style={{
                              color: isExp ? '#f87171' : isNear ? '#fbbf24' : '#34d399',
                              fontWeight: 700,
                            }}
                          >
                            {isExp ? 'EXPIRED' : isNear ? `${sh.daysUntilExpiry}d left` : 'FRESH'}
                          </span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {isExp && (
                          <button
                            className="ios-btn ios-pill"
                            onClick={() => {
                              removeExpiredByEmployee(sh.instanceId);
                              pushToast('Expired Batch Removed', `Employee replaced ${prod.name} with fresh stock.`, 'success');
                            }}
                            style={{
                              padding: '5px 10px',
                              background: '#ef4444',
                              color: '#fff',
                              fontSize: 11,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <Trash2 size={12} />
                            Clear & Replace
                          </button>
                        )}
                        {sh.stock < sh.maxStock && !isExp && (
                          <button
                            className="ios-btn ios-pill"
                            onClick={() => {
                              restockShelfByEmployee(sh.instanceId);
                              pushToast('Shelf Restocked', `Employee refilled ${prod.name} to ${sh.maxStock}.`, 'success');
                            }}
                            style={{
                              padding: '5px 10px',
                              background: '#0ea5e9',
                              color: '#fff',
                              fontSize: 11,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <RefreshCw size={12} />
                            Refill
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: DYNAMIC PRICING */}
          {tab === 'pricing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Changes update live shelf tags & future cart picks (existing items in cart stay price-locked).
              </div>
              {PRODUCT_CATALOG.slice(0, 24).map((prod) => {
                const eff = getEffectiveProductPrice(prod, offerRules);
                return (
                  <div
                    key={prod.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 12px',
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.05)',
                      fontSize: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700 }}>{prod.name}</div>
                      <div style={{ fontSize: 11, color: '#34d399' }}>
                        MRP ₹{eff.baseMrp} → Active ₹{eff.effectiveUnitPrice}{' '}
                        {eff.offerBadge ? `(${eff.offerBadge})` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <select
                        value={eff.offerType}
                        onChange={(e) => {
                          const ot = e.target.value as OfferType;
                          updateProductOffer(prod.id, ot, ot === 'percent' || ot === 'festival' ? 15 : 0);
                        }}
                        style={{
                          padding: '5px 8px',
                          borderRadius: 8,
                          background: '#0f172a',
                          color: '#fff',
                          border: '1px solid rgba(255,255,255,0.2)',
                          fontSize: 11.5,
                        }}
                      >
                        <option value="none">Standard MRP</option>
                        <option value="percent">15% Discount</option>
                        <option value="festival">Festival 20% Off</option>
                        <option value="bogo">Buy 1 Get 1</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: CUSTOMER SATISFACTION */}
          {tab === 'satisfaction' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 14, borderRadius: 14, background: 'rgba(16,185,129,0.14)' }}>
                <div style={{ fontSize: 36, fontWeight: 900, color: '#34d399' }}>{satisfaction.overallScore}%</div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>Average Customer Happiness</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Responds dynamically to shelf stock, expiry cleanup, floor cleanliness & checkout speed.
                  </div>
                </div>
              </div>

              {[
                ['Product Availability', satisfaction.productAvailability],
                ['Shelf Organization', satisfaction.shelfOrganization],
                ['Checkout Speed', satisfaction.checkoutSpeed],
                ['Store Cleanliness', satisfaction.storeCleanliness],
                ['Staff Assistance', satisfaction.staffAssistance],
              ].map(([lbl, val]) => (
                <div key={String(lbl)} style={{ fontSize: 12.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span>{lbl}</span>
                    <strong>{val}%</strong>
                  </div>
                  <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.1)' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${val}%`,
                        borderRadius: 999,
                        background: Number(val) >= 80 ? '#10b981' : '#f59e0b',
                      }}
                    />
                  </div>
                </div>
              ))}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                {satisfaction.feedbackLog.map((fb) => (
                  <div
                    key={fb.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 12px',
                      borderRadius: 10,
                      background: fb.tone === 'warning' ? 'rgba(245,158,11,0.14)' : 'rgba(16,185,129,0.12)',
                      fontSize: 12,
                    }}
                  >
                    <AlertCircle size={14} color={fb.tone === 'warning' ? '#fbbf24' : '#34d399'} />
                    <span>{fb.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: DAY/NIGHT, WEATHER & PA */}
          {tab === 'environment' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    TIME OF DAY (OPEN SKY &amp; CELESTIAL ARC)
                  </span>
                  <button
                    className="ios-btn ios-pill"
                    onClick={() => setAutoDayNightCycle(!autoDayNightCycle)}
                    style={{
                      padding: '4px 10px',
                      background: autoDayNightCycle ? '#10b981' : 'rgba(255,255,255,0.1)',
                      color: '#fff',
                      fontSize: 11,
                    }}
                  >
                    Auto Cycle: {autoDayNightCycle ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                  {(['morning', 'afternoon', 'evening', 'night'] as TimeOfDay[]).map((tod) => (
                    <button
                      key={tod}
                      className="ios-btn ios-pill"
                      onClick={() => setTimeOfDay(tod)}
                      style={{
                        padding: '10px',
                        textTransform: 'capitalize',
                        background: timeOfDay === tod ? '#38bdf8' : 'rgba(255,255,255,0.08)',
                        color: '#fff',
                        fontSize: 12.5,
                      }}
                    >
                      {tod}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    OUTDOOR WEATHER (GRADUAL CLOUDS, RAIN &amp; WET ROADS)
                  </span>
                  <button
                    className="ios-btn ios-pill"
                    onClick={() => setAutoWeatherCycle(!autoWeatherCycle)}
                    style={{
                      padding: '4px 10px',
                      background: autoWeatherCycle ? '#10b981' : 'rgba(255,255,255,0.1)',
                      color: '#fff',
                      fontSize: 11,
                    }}
                  >
                    Auto Weather: {autoWeatherCycle ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
                  {(
                    [
                      { id: 'sunny', label: 'Sunny' },
                      { id: 'cloudy', label: 'Cloudy' },
                      { id: 'light_rain', label: 'Light Rain' },
                      { id: 'heavy_rain', label: 'Heavy Rain' },
                      { id: 'stormy', label: 'Stormy' },
                    ] as Array<{ id: WeatherCondition; label: string }>
                  ).map((w) => (
                    <button
                      key={w.id}
                      className="ios-btn ios-pill"
                      onClick={() => setWeather(w.id)}
                      style={{
                        padding: '10px 6px',
                        background: weather === w.id ? '#0ea5e9' : 'rgba(255,255,255,0.08)',
                        color: '#fff',
                        fontSize: 11.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                      }}
                    >
                      <CloudRain size={13} />
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  TRIGGER STORE PA VOICE ANNOUNCEMENT
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {STORE_ANNOUNCEMENTS.map((msg) => (
                    <button
                      key={msg}
                      className="ios-btn"
                      onClick={() => voiceAnnouncements.announce(msg, true)}
                      style={{
                        padding: '9px 12px',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.06)',
                        color: '#fff',
                        textAlign: 'left',
                        fontSize: 12,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Volume2 size={14} color="#34d399" />
                      {msg}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
