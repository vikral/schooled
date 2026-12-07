import { TestBed } from '@angular/core/testing';
import { MockSettingsApi, previewTemplate } from './settings';
import { MockSessionApi, SESSION_API } from './session';

describe('MockSettingsApi', () => {
  beforeEach(() => localStorage.removeItem('schooled.school-brand.dps'));
  afterEach(() => localStorage.removeItem('schooled.school-brand.dps'));

  it('updates the school profile and protects the last administrator', async () => {
    TestBed.configureTestingModule({ providers: [MockSettingsApi, { provide: SESSION_API, useClass: MockSessionApi }] });
    const api = TestBed.inject(MockSettingsApi);
    const auth = TestBed.inject(SESSION_API);
    const credentials = { password: 'SchoolDemo2026', schoolCode: 'dps' };
    await auth.login({ ...credentials, email: 'admin@schooled.test' });
    const school = await api.profile();
    const logo = 'data:image/png;base64,iVBORw0KGgo=';
    await api.saveProfile({ ...school, name: 'Delhi Public School North', logo });
    expect((await api.profile()).name).toBe('Delhi Public School North');
    expect(await auth.schoolBrand('DPS')).toMatchObject({ name: 'Delhi Public School North', logo });
    expect(auth.current()?.schoolName).toBe('Delhi Public School North');
    const admin = (await api.users(1)).items[0];
    await expect(api.saveUser({ ...admin, status: 'disabled' })).rejects.toThrow('at least one active administrator');
    expect(previewTemplate('Hello {{student_name}}')).toBe('Hello Kabir Singh');
    await auth.login({ ...credentials, email: 'parent@schooled.test' });
    await expect(api.profile()).rejects.toThrow('access expired');
    await expect(auth.saveSchoolBrand('Unauthorized name', null)).rejects.toThrow('Only an administrator');
  });
});
