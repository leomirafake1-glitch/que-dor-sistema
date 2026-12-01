import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AppBar, Box, Chip, Drawer, IconButton, InputAdornment, List, ListItemButton, ListItemIcon, ListItemText,
  TextField, Toolbar, Tooltip, Typography, useMediaQuery,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import PeopleIcon from '@mui/icons-material/People';
import PieChartIcon from '@mui/icons-material/PieChart';
import BadgeIcon from '@mui/icons-material/Badge';
import AssignmentIcon from '@mui/icons-material/Assignment';
import SettingsIcon from '@mui/icons-material/Settings';
import PhoneIphoneIcon from '@mui/icons-material/PhoneIphone';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import MenuIcon from '@mui/icons-material/Menu';
import { useDados } from '../dados/contexto';
import Marca from '../componentes/Marca';

const LARGO = 220;
const ESTREITO = 64;

export function SeloDemonstracao() {
  return <Chip size="small" color="warning" label="Modo demonstração" sx={{ fontWeight: 600 }} className="sem-impressao" />;
}

export default function Layout() {
  const { usuario, auth, atualizarSessao } = useDados();
  const celular = useMediaQuery('(max-width:700px)');
  const [aberto, setAberto] = useState(!celular);
  const navegar = useNavigate();
  const local = useLocation();
  const [params] = useSearchParams();
  const [busca, setBusca] = useState(params.get('busca') ?? '');

  useEffect(() => setAberto(!celular), [celular]);

  const buscar = (v: string) => {
    setBusca(v);
    navegar(`/pacientes${v.trim() ? `?busca=${encodeURIComponent(v)}` : ''}`, { replace: local.pathname === '/pacientes' });
  };

  const itens = [
    { rotulo: 'Pacientes', para: '/pacientes', icone: <PeopleIcon /> },
    { rotulo: 'Relatórios', para: '/relatorios', icone: <PieChartIcon /> },
    ...(usuario?.admin
      ? [
          { rotulo: 'Equipe', para: '/equipe', icone: <BadgeIcon /> },
          { rotulo: 'Questionários', para: '/questionarios', icone: <AssignmentIcon /> },
          { rotulo: 'Configurações', para: '/configuracoes', icone: <SettingsIcon /> },
        ]
      : []),
  ];
  const largura = aberto ? LARGO : ESTREITO;

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Drawer
        variant="permanent"
        className="sem-impressao"
        sx={{ width: largura, flexShrink: 0, '& .MuiDrawer-paper': { width: largura, overflowX: 'hidden', transition: 'width .2s' } }}
      >
        <Toolbar sx={{ justifyContent: aberto ? 'space-between' : 'center', px: 1 }}>
          {aberto && <Marca />}
          <IconButton aria-label={aberto ? 'Recolher menu' : 'Abrir menu'} onClick={() => setAberto(!aberto)}>
            {aberto ? <ChevronLeftIcon /> : <MenuIcon />}
          </IconButton>
        </Toolbar>
        <List component="nav" aria-label="Menu principal">
          {itens.map((i) => (
            <Tooltip key={i.para} title={aberto ? '' : i.rotulo} placement="right">
              <ListItemButton component={Link} to={i.para} selected={local.pathname.startsWith(i.para)} aria-label={i.rotulo}>
                <ListItemIcon sx={{ minWidth: 40 }}>{i.icone}</ListItemIcon>
                {aberto && <ListItemText primary={i.rotulo} />}
              </ListItemButton>
            </Tooltip>
          ))}
          <Tooltip title={aberto ? '' : 'Área do Paciente'} placement="right">
            <ListItemButton component="a" href="/area-paciente" target="_blank" rel="noopener" aria-label="Área do Paciente">
              <ListItemIcon sx={{ minWidth: 40 }}><PhoneIphoneIcon /></ListItemIcon>
              {aberto && <ListItemText primary="Área do Paciente" />}
            </ListItemButton>
          </Tooltip>
        </List>
        <Box sx={{ mt: 'auto', p: 2, textAlign: 'center' }}>
          {aberto && usuario && <Typography variant="caption" display="block" color="text.secondary" noWrap>{usuario.nome}</Typography>}
          <ListItemButton
            sx={{ justifyContent: 'center' }}
            onClick={async () => { auth.sair(); await atualizarSessao(); navegar('/login'); }}
          >
            <Typography variant="button">SAIR</Typography>
          </ListItemButton>
        </Box>
      </Drawer>
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <AppBar position="sticky" color="inherit" elevation={1} className="sem-impressao">
          <Toolbar sx={{ gap: 2 }}>
            <TextField
              variant="standard"
              placeholder="Pesquisar paciente (mín. 4 caracteres)..."
              value={busca}
              onChange={(e) => buscar(e.target.value)}
              sx={{ flexGrow: 1, maxWidth: 520 }}
              slotProps={{ input: { disableUnderline: true, startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> },
                htmlInput: { 'aria-label': 'Pesquisar paciente' } }}
            />
            <Box sx={{ flexGrow: 1 }} />
            <SeloDemonstracao />
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ p: { xs: 1.5, md: 3 } }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
