import {act, screen} from '@testing-library/react';
import {userEvent} from '@testing-library/user-event';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Content} from '../../src/components/Content';
import {formClient} from '../../src/services/formClient';
import {renderWithProviders} from '../renderWithProviders';
import {mockAuth} from '../testdata/TestUsers';
import {TestForms} from '../testdata/TestForms';
import {installFakeModelContext, removeFakeModelContext, toolNamed} from '../testdata/FakeModelContext';

vi.mock('react-oidc-context');
vi.mock('../../src/pages/Forms', () => ({Forms: () => <div>forms-page</div>}));
vi.mock('../../src/pages/FormSubmissions', () => ({FormSubmissions: () => <div>submissions-page</div>}));
vi.mock('../../src/pages/FormSubmission', () => ({FormSubmission: () => <div>form-page</div>}));
vi.mock('../../src/services/formClient', () => ({
  formClient: {
    getForms: vi.fn(),
    getForm: vi.fn(),
  },
}));

describe('Content routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    removeFakeModelContext();
  });

  it('redirects unauthenticated user from a protected route to the login page without navigation', async () => {
    const user = userEvent.setup();
    const auth = mockAuth({user: null, isAuthenticated: false});
    renderWithProviders(<Content/>, {route: '/submissions'});

    expect(screen.queryByText('submissions-page')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.getByText('content.pleaseLogIn')).toBeInTheDocument();

    await user.click(screen.getByRole('button', {name: 'navigation.login'}));
    expect(auth.signinRedirect).toHaveBeenCalled();
  });

  it('shows navigation and the requested page for authenticated user', () => {
    mockAuth();
    renderWithProviders(<Content/>, {route: '/submissions'});

    expect(screen.getByRole('navigation')).toBeInTheDocument();
    expect(screen.getByText('submissions-page')).toBeInTheDocument();
  });

  it('offers list_forms and open_form only while signed in', () => {
    const {tools} = installFakeModelContext();
    mockAuth({user: null, isAuthenticated: false});
    const signedOut = renderWithProviders(<Content/>, {route: '/submissions'});
    expect(tools.size).toBe(0);
    signedOut.unmount();

    mockAuth();
    renderWithProviders(<Content/>, {route: '/submissions'});
    expect([...tools.keys()].sort()).toEqual(['list_forms', 'open_form']);
  });

  it('list_forms returns the form keys and titles', async () => {
    const {tools} = installFakeModelContext();
    mockAuth();
    vi.mocked(formClient.getForms).mockResolvedValue([{formKey: 'contact', title: 'Contact Form'}]);
    renderWithProviders(<Content/>, {route: '/submissions'});

    const result = await toolNamed(tools, 'list_forms').execute({});
    expect(JSON.parse(result.content[0].text)).toEqual([{formKey: 'contact', title: 'Contact Form'}]);
  });

  it('open_form navigates to the form page', async () => {
    const {tools} = installFakeModelContext();
    mockAuth();
    vi.mocked(formClient.getForm).mockResolvedValue(TestForms.contact);
    renderWithProviders(<Content/>, {route: '/submissions'});

    await act(async () => {
      await toolNamed(tools, 'open_form').execute({formKey: 'contact'});
    });
    expect(await screen.findByText('form-page')).toBeInTheDocument();
  });

  it('open_form with an unknown key returns an error and leaves the user where they are', async () => {
    const {tools} = installFakeModelContext();
    mockAuth();
    vi.mocked(formClient.getForm).mockRejectedValue(new Error('Not found'));
    renderWithProviders(<Content/>, {route: '/submissions'});

    const result = await toolNamed(tools, 'open_form').execute({formKey: 'nope'});
    expect(result.isError).toBe(true);
    expect(screen.getByText('submissions-page')).toBeInTheDocument();
    expect(screen.queryByText('form-page')).not.toBeInTheDocument();
  });

  it('redirects authenticated user away from the login page', () => {
    mockAuth();
    renderWithProviders(<Content/>, {route: '/login'});

    expect(screen.getByText('forms-page')).toBeInTheDocument();
    expect(screen.queryByText('content.pleaseLogIn')).not.toBeInTheDocument();
  });
});
