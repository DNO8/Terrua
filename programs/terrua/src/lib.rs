use solana_program::{
    account_info::{next_account_info, AccountInfo},
    entrypoint, entrypoint::ProgramResult,
    program::invoke_signed, program_error::ProgramError, pubkey::Pubkey,
    system_instruction, system_program, sysvar::{instructions::{load_current_index_checked, load_instruction_at_checked}, rent::Rent, Sysvar},
};

entrypoint!(process_instruction);

const LOT_SEED: &[u8] = b"terrua-lot-v1";
const BOTTLE_SEED: &[u8] = b"terrua-bottle-v1";
const LOT_MAGIC: &[u8; 8] = b"TERLOT01";
const BOTTLE_MAGIC: &[u8; 8] = b"TERBOT01";
const LOT_LEN: usize = 8 + 32 + 2 + 2 + 32;
const BOTTLE_LEN: usize = 8 + 32 + 2 + 1;
const MAX_BOTTLES: u16 = 1_200;
const HISTORY_SEED: &[u8] = b"terrua-history-v1";
const HISTORY_MAGIC: &[u8; 8] = b"TERPRO01";
const HISTORY_LEN: usize = 361;
const ROLE_OFFSET: usize = 233;
const CORE_PROGRAM: Pubkey = solana_program::pubkey!("CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d");
const STAGE_ORDER: ProgramError = ProgramError::Custom(3);
const FINAL_MINT: ProgramError = ProgramError::Custom(4);
const WRONG_ROLE: ProgramError = ProgramError::Custom(5);

const DUPLICATE: ProgramError = ProgramError::Custom(1);
const WITHDRAWN: ProgramError = ProgramError::Custom(2);

pub fn process_instruction(
    program: &Pubkey,
    accounts: &[AccountInfo],
    data: &[u8],
) -> ProgramResult {
    match data {
        [0, a, b, x, y, digest @ ..] if digest.len() == 32 => {
            let capacity = u16::from_le_bytes([*x, *y]);
            if !(1..=MAX_BOTTLES).contains(&capacity) || digest.iter().all(|&v| v == 0) {
                return Err(ProgramError::InvalidInstructionData);
            }
            let lot_id = [*a, *b];
            let iter = &mut accounts.iter();
            let issuer = next_account_info(iter)?;
            let lot = next_account_info(iter)?;
            let system = next_account_info(iter)?;
            let seeds = &[LOT_SEED, issuer.key.as_ref(), &lot_id];
            open_pda(program, issuer, lot, system, seeds, LOT_LEN)?;
            let mut state = lot.try_borrow_mut_data()?;
            state[..8].copy_from_slice(LOT_MAGIC);
            state[8..40].copy_from_slice(issuer.key.as_ref());
            state[40..42].copy_from_slice(&lot_id);
            state[42..44].copy_from_slice(&capacity.to_le_bytes());
            state[44..].copy_from_slice(digest);
            Ok(())
        }
        [action @ (1 | 2), a, b, x, y] => {
            let lot_id = [*a, *b];
            let serial = [*x, *y];
            let number = u16::from_le_bytes(serial);
            let iter = &mut accounts.iter();
            let issuer = next_account_info(iter)?;
            let lot = next_account_info(iter)?;
            let bottle = next_account_info(iter)?;
            if !issuer.is_signer {
                return Err(ProgramError::MissingRequiredSignature);
            }
            let lot_pda = Pubkey::find_program_address(&[LOT_SEED, issuer.key.as_ref(), &lot_id], program).0;
            if lot.key != &lot_pda || lot.owner != program {
                return Err(ProgramError::InvalidAccountData);
            }
            let lot_state = lot.try_borrow_data()?;
            if lot_state.len() != LOT_LEN || &lot_state[..8] != LOT_MAGIC
                || &lot_state[8..40] != issuer.key.as_ref() || lot_state[40..42] != lot_id
            {
                return Err(ProgramError::InvalidAccountData);
            }
            let capacity = u16::from_le_bytes([lot_state[42], lot_state[43]]);
            if capacity > MAX_BOTTLES || !(1..=capacity).contains(&number) {
                return Err(ProgramError::InvalidInstructionData);
            }
            let seeds = &[BOTTLE_SEED, lot.key.as_ref(), &serial];
            if *action == 1 {
                let system = next_account_info(iter)?;
                open_pda(program, issuer, bottle, system, seeds, BOTTLE_LEN)?;
                let mut state = bottle.try_borrow_mut_data()?;
                state[..8].copy_from_slice(BOTTLE_MAGIC);
                state[8..40].copy_from_slice(lot.key.as_ref());
                state[40..42].copy_from_slice(&serial);
                state[42] = 1;
            } else {
                let pda = Pubkey::find_program_address(seeds, program).0;
                if bottle.key != &pda || bottle.owner != program || !bottle.is_writable {
                    return Err(ProgramError::InvalidAccountData);
                }
                let mut state = bottle.try_borrow_mut_data()?;
                if state.len() != BOTTLE_LEN || &state[..8] != BOTTLE_MAGIC
                    || &state[8..40] != lot.key.as_ref() || state[40..42] != serial
                {
                    return Err(ProgramError::InvalidAccountData);
                }
                match state[42] {
                    1 => state[42] = 2,
                    2 => return Err(WITHDRAWN),
                    _ => return Err(ProgramError::InvalidAccountData),
                }
            }
            Ok(())
        }
        [3, a, b, x, y, stage, tail @ ..] => {
            if !(1..=4).contains(stage) || tail.len() != if *stage == 4 { 96 } else { 32 }
                || tail[..32].iter().all(|&value| value == 0)
            {
                return Err(ProgramError::InvalidInstructionData);
            }
            record_production_stage(program, accounts, [*a, *b], [*x, *y], *stage, tail)
        }
        [4, a, b, x, y, roles @ ..] if roles.len() == 4 * 32 => {
            configure_production_roles(program, accounts, [*a, *b], [*x, *y], roles)
        }
        _ => Err(ProgramError::InvalidInstructionData),
    }
}

fn valid_production_bottle(
    program: &Pubkey, issuer: &AccountInfo, lot: &AccountInfo, bottle: &AccountInfo,
    lot_id: [u8; 2], serial: [u8; 2],
) -> ProgramResult {
    let expected_lot = Pubkey::find_program_address(&[LOT_SEED, issuer.key.as_ref(), &lot_id], program).0;
    let expected_bottle = Pubkey::find_program_address(&[BOTTLE_SEED, expected_lot.as_ref(), &serial], program).0;
    if lot.key != &expected_lot || lot.owner != program || bottle.key != &expected_bottle || bottle.owner != program {
        return Err(ProgramError::InvalidAccountData);
    }
    let lot_state = lot.try_borrow_data()?;
    let bottle_state = bottle.try_borrow_data()?;
    if lot_state.len() != LOT_LEN || &lot_state[..8] != LOT_MAGIC || lot_state[40..42] != lot_id
        || &lot_state[8..40] != issuer.key.as_ref()
        || bottle_state.len() != BOTTLE_LEN || &bottle_state[..8] != BOTTLE_MAGIC
        || &bottle_state[8..40] != lot.key.as_ref() || bottle_state[40..42] != serial
    {
        return Err(ProgramError::InvalidAccountData);
    }
    if bottle_state[42] != 1 {
        return Err(WITHDRAWN);
    }
    Ok(())
}

fn configure_production_roles(
    program: &Pubkey, accounts: &[AccountInfo], lot_id: [u8; 2], serial: [u8; 2], roles: &[u8],
) -> ProgramResult {
    let iter = &mut accounts.iter();
    let issuer = next_account_info(iter)?;
    let payer = next_account_info(iter)?;
    let lot = next_account_info(iter)?;
    let bottle = next_account_info(iter)?;
    let history = next_account_info(iter)?;
    let system = next_account_info(iter)?;
    if !issuer.is_signer {
        return Err(ProgramError::MissingRequiredSignature);
    }
    valid_production_bottle(program, issuer, lot, bottle, lot_id, serial)?;
    for (i, key) in roles.chunks_exact(32).enumerate() {
        if key.iter().all(|&x| x == 0) || roles.chunks_exact(32).take(i).any(|previous| previous == key) {
            return Err(WRONG_ROLE);
        }
    }
    let seeds = &[HISTORY_SEED, bottle.key.as_ref()];
    open_pda(program, payer, history, system, seeds, HISTORY_LEN)?;
    let mut state = history.try_borrow_mut_data()?;
    state[..8].copy_from_slice(HISTORY_MAGIC);
    state[8..40].copy_from_slice(bottle.key.as_ref());
    state[ROLE_OFFSET..].copy_from_slice(roles);
    Ok(())
}

fn record_production_stage(
    program: &Pubkey, accounts: &[AccountInfo], lot_id: [u8; 2], serial: [u8; 2], stage: u8, payload: &[u8],
) -> ProgramResult {
    let iter = &mut accounts.iter();
    let actor = next_account_info(iter)?;
    let issuer = next_account_info(iter)?;
    let lot = next_account_info(iter)?;
    let bottle = next_account_info(iter)?;
    let history = next_account_info(iter)?;
    if !actor.is_signer {
        return Err(ProgramError::MissingRequiredSignature);
    }
    valid_production_bottle(program, issuer, lot, bottle, lot_id, serial)?;
    let expected_history = Pubkey::find_program_address(&[HISTORY_SEED, bottle.key.as_ref()], program).0;
    if history.key != &expected_history || history.owner != program || !history.is_writable {
        return Err(ProgramError::InvalidAccountData);
    }
    let mut state = history.try_borrow_mut_data()?;
    if state.len() != HISTORY_LEN || &state[..8] != HISTORY_MAGIC || &state[8..40] != bottle.key.as_ref() {
        return Err(ProgramError::InvalidAccountData);
    }
    let index = usize::from(stage - 1);
    let role_slot = ROLE_OFFSET + index * 32;
    if &state[role_slot..role_slot + 32] != actor.key.as_ref() {
        return Err(WRONG_ROLE);
    }
    if state[40].checked_add(1) != Some(stage) {
        return Err(STAGE_ORDER);
    }
    let slot = 41 + index * 32;
    if stage == 4 {
        let asset = Pubkey::new_from_array(payload[32..64].try_into().map_err(|_| FINAL_MINT)?);
        let metadata = &payload[64..96];
        if metadata.iter().all(|&x| x == 0) {
            return Err(FINAL_MINT);
        }
        let payer = next_account_info(iter)?;
        let instructions = next_account_info(iter)?;
        if !payer.is_signer {
            return Err(ProgramError::MissingRequiredSignature);
        }
        verify_nft_follows(program, instructions, actor.key, payer.key, issuer.key, &asset)?;
        state[169..201].copy_from_slice(asset.as_ref());
        state[201..233].copy_from_slice(metadata);
    }
    state[slot..slot + 32].copy_from_slice(&payload[..32]);
    state[40] = stage;
    Ok(())
}

fn verify_nft_follows(
    program: &Pubkey, sysvar: &AccountInfo, actor: &Pubkey, payer: &Pubkey, issuer: &Pubkey, asset: &Pubkey,
) -> ProgramResult {
    if asset == actor || asset == issuer || asset == payer || asset == program || asset == &CORE_PROGRAM || asset == &system_program::ID {
        return Err(FINAL_MINT);
    }
    let current = usize::from(load_current_index_checked(sysvar).map_err(|_| FINAL_MINT)?);
    let this = load_instruction_at_checked(current, sysvar).map_err(|_| FINAL_MINT)?;
    let next = load_instruction_at_checked(current + 1, sysvar).map_err(|_| FINAL_MINT)?;
    // Core CreateV2(20), account state(0), paired with the same asset.
    // The bottling wallet signs the authority; rent payer can be independent.
    if this.program_id != *program || next.program_id != CORE_PROGRAM || !next.data.starts_with(&[20, 0])
        || next.accounts.len() != 8 || next.accounts[0].pubkey != *asset
        || !next.accounts[0].is_signer || !next.accounts[0].is_writable
        || next.accounts[2].pubkey != *actor || !next.accounts[2].is_signer
        || next.accounts[3].pubkey != *payer || !next.accounts[3].is_signer
        || next.accounts[4].pubkey != *issuer || next.accounts[5].pubkey != *issuer
    {
        return Err(FINAL_MINT);
    }
    Ok(())
}

// An unfunded PDA can be created directly. A system-owned, empty PDA someone
// has pre-funded can be allocated and assigned, avoiding a lamport-griefing DoS.
fn open_pda<'a>(
    program: &Pubkey, payer: &AccountInfo<'a>, target: &AccountInfo<'a>,
    system: &AccountInfo<'a>, seeds: &[&[u8]], size: usize,
) -> ProgramResult {
    if !payer.is_signer {
        return Err(ProgramError::MissingRequiredSignature);
    }
    if !payer.is_writable || !target.is_writable || system.key != &system_program::ID {
        return Err(ProgramError::InvalidArgument);
    }
    let (expected, bump) = Pubkey::find_program_address(seeds, program);
    if target.key != &expected {
        return Err(ProgramError::InvalidSeeds);
    }
    if target.owner == program {
        return Err(DUPLICATE);
    }
    if target.owner != &system_program::ID || !target.data_is_empty() {
        return Err(ProgramError::IllegalOwner);
    }
    let bump = [bump];
    let mut signed = seeds.to_vec();
    signed.push(&bump);
    let rent = Rent::get()?.minimum_balance(size);
    let current = target.lamports();
    if current == 0 {
        invoke_signed(
            &system_instruction::create_account(payer.key, target.key, rent, size as u64, program),
            &[payer.clone(), target.clone(), system.clone()], &[&signed],
        )
    } else {
        if current < rent {
            invoke_signed(
                &system_instruction::transfer(payer.key, target.key, rent - current),
                &[payer.clone(), target.clone(), system.clone()], &[],
            )?;
        }
        invoke_signed(
            &system_instruction::allocate(target.key, size as u64),
            &[target.clone(), system.clone()], &[&signed],
        )?;
        invoke_signed(
            &system_instruction::assign(target.key, program),
            &[target.clone(), system.clone()], &[&signed],
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn create_requires_issuer_and_rejects_duplicate_lot() {
        let program = Pubkey::new_unique();
        let issuer = Pubkey::new_unique();
        let system = system_program::ID;
        let id = [1, 0];
        let lot = Pubkey::find_program_address(&[LOT_SEED, issuer.as_ref(), &id], &program).0;
        let owner = system_program::ID;
        let (mut issuer_balance, mut lot_balance, mut sys_balance) = (1_000, 2_000, 0);
        let (mut i_buf, mut l_buf, mut s_buf) = ([], [0; LOT_LEN], []);
        let mut ix = vec![0, 1, 0, 0xb0, 4];
        ix.extend([1; 32]);
        let mut accounts = [
            AccountInfo::new(&issuer, false, true, &mut issuer_balance, &mut i_buf, &owner, false, 0),
            AccountInfo::new(&lot, false, true, &mut lot_balance, &mut l_buf, &program, false, 0),
            AccountInfo::new(&system, false, false, &mut sys_balance, &mut s_buf, &owner, true, 0),
        ];
        assert_eq!(process_instruction(&program, &accounts, &ix), Err(ProgramError::MissingRequiredSignature));
        accounts[0].is_signer = true;
        assert_eq!(process_instruction(&program, &accounts, &ix), Err(DUPLICATE));
        ix[3] += 1; // 1201 is outside the modelled lot size.
        assert_eq!(process_instruction(&program, &accounts, &ix), Err(ProgramError::InvalidInstructionData));
    }

    #[test]
    fn bottle_rejects_duplicate_range_wrong_signer_and_repeated_withdrawal() {
        let program = Pubkey::new_unique();
        let issuer_key = Pubkey::new_unique();
        let other_key = Pubkey::new_unique();
        let lot_id = 1u16.to_le_bytes();
        let serial = 401u16.to_le_bytes();
        let lot = Pubkey::find_program_address(&[LOT_SEED, issuer_key.as_ref(), &lot_id], &program).0;
        let bottle = Pubkey::find_program_address(&[BOTTLE_SEED, lot.as_ref(), &serial], &program).0;
        let system = system_program::ID;
        let (mut i, mut j, mut l, mut b, mut s) = (10, 10, 10, 10, 0);
        let (mut i_buf, mut j_buf, mut l_buf, mut b_buf, mut s_buf) = ([], [], [0; LOT_LEN], [0; BOTTLE_LEN], []);
        l_buf[..8].copy_from_slice(LOT_MAGIC);
        l_buf[8..40].copy_from_slice(issuer_key.as_ref());
        l_buf[40..42].copy_from_slice(&lot_id);
        l_buf[42..44].copy_from_slice(&MAX_BOTTLES.to_le_bytes());
        b_buf[..8].copy_from_slice(BOTTLE_MAGIC);
        b_buf[8..40].copy_from_slice(lot.as_ref());
        b_buf[40..42].copy_from_slice(&serial);
        b_buf[42] = 1;

        let issuer = AccountInfo::new(&issuer_key, true, true, &mut i, &mut i_buf, &system, false, 0);
        let other = AccountInfo::new(&other_key, true, true, &mut j, &mut j_buf, &system, false, 0);
        let lot_account = AccountInfo::new(&lot, false, false, &mut l, &mut l_buf, &program, false, 0);
        let bottle_account = AccountInfo::new(&bottle, false, true, &mut b, &mut b_buf, &program, false, 0);
        let system_account = AccountInfo::new(&system, false, false, &mut s, &mut s_buf, &system, true, 0);
        let mut accounts = [issuer, lot_account, bottle_account, system_account];
        let issue = [1, 1, 0, serial[0], serial[1]];
        let withdraw = [2, 1, 0, serial[0], serial[1]];
        assert_eq!(process_instruction(&program, &accounts, &[1, 1, 0, 0, 0]), Err(ProgramError::InvalidInstructionData));
        assert_eq!(process_instruction(&program, &accounts, &issue), Err(DUPLICATE));
        assert_eq!(process_instruction(&program, &[other, accounts[1].clone(), accounts[2].clone()], &withdraw),
                   Err(ProgramError::InvalidAccountData));
        accounts[0].is_signer = false;
        assert_eq!(process_instruction(&program, &accounts, &withdraw), Err(ProgramError::MissingRequiredSignature));
        accounts[0].is_signer = true;
        assert_eq!(process_instruction(&program, &accounts, &withdraw), Ok(()));
        assert_eq!(accounts[2].try_borrow_data().unwrap()[42], 2);
        assert_eq!(process_instruction(&program, &accounts, &withdraw), Err(WITHDRAWN));
    }
}
